import type {
	Map as MapLibreMap,
	MapGeoJSONFeature,
	MapMouseEvent,
	PointLike,
	Subscription
} from 'maplibre-gl';
import type { DependentRegistration, StyleRegistry } from './registry.js';

/**
 * The pointer hub: one per `<MapLibre>`, the single place that asks MapLibre
 * which features are under the pointer, for every component that wants to
 * know, and that owns the map's cursor while a layer under the pointer asks
 * for one.
 *
 * MapLibre's layer-scoped events query the rendered features once per
 * listener, so N interested layers cost N queries on every pointer move. The
 * hub queries once per pointer event, for all the layers its listeners and
 * hover layers read together, and hands each its share. It listens to the
 * map only while something listens to it, and queries only for the events
 * someone takes. A hover layer hears of the feature under the pointer only
 * when it changes.
 *
 * Hover state is feature state, which lives in the source rather than in a
 * layer: two layers drawing one source, a fill and its outline, can hover
 * the same feature. The hub keeps one `hover` key per feature for as long as
 * any layer hovers it, through the style registry, which puts it back after
 * a style swap or a source recreate. It sets and removes that key alone, so
 * the state the app keeps on the feature stays.
 *
 * Hover is a mouse and pen matter: it ends when the pointer leaves the map,
 * when a finger touches it, and never starts from the mouse events browsers
 * emulate after a tap, which would leave the tapped feature hovered with no
 * pointer left to move off it.
 */

/** Something that receives the features under the pointer. */
export interface PointerListener {
	/** The layers whose features it receives, or `undefined` for every layer in the style. */
	readonly layers: readonly string[] | undefined;
	/** Whether it takes clicks now. Read again after `update()`. */
	readonly clicks: boolean;
	/** Whether it takes pointer moves now. Read again after `update()`. */
	readonly moves: boolean;
	/** A click, with the features of every listener's layers under it, top-most first. */
	click(event: MapMouseEvent, features: MapGeoJSONFeature[]): void;
	/** A mouse or pen move, likewise. Not the mouse events a browser emulates after a tap. */
	move(event: MapMouseEvent, features: MapGeoJSONFeature[]): void;
}

/** A layer component that follows the feature under the pointer. Its fields are read again after `update()`. */
export interface HoverLayer {
	readonly id: string;
	/** The map's cursor while the pointer is over this layer, if any. */
	readonly cursor: string | undefined;
	/** Keep a `hover` feature state on its feature under the pointer. */
	readonly manageState: boolean;
	/** Where that state goes: the source the layer draws, and its source layer. */
	readonly source: string | undefined;
	readonly sourceLayer: string | undefined;
	/** Its top-most feature under the pointer changed, to `null` when there is none. */
	hover(feature: MapGeoJSONFeature | null): void;
}

export interface PointerRegistration {
	/** What the listener reads or takes has changed. */
	update(): void;
	remove(): void;
}

export interface PointerHubOptions {
	/** Holds hover state, and puts it back after a style swap or a source recreate. */
	readonly registry: Pick<StyleRegistry, 'addDependent'>;
	/** Where the problems the hub finds go. */
	report(error: Error): void;
}

export interface PointerHub {
	add(listener: PointerListener): PointerRegistration;
	addLayer(layer: HoverLayer): PointerRegistration;
	/**
	 * The rendered features inside a box of two screen points, of `layers`,
	 * or of every layer in the style when it is `undefined`, top-most first.
	 * A layer not in the style is left out; empty while there is no map.
	 */
	query(
		box: readonly [PointLike, PointLike],
		layers: readonly string[] | undefined
	): MapGeoJSONFeature[];
	/** The map exists: listen to it while there are listeners. */
	start(map: MapLibreMap): void;
	/** The map is going away. */
	stop(): void;
}

/** Which layers one kind of pointer event is queried for. Never handed out, so never changed. */
type Plan = { readonly every: boolean; readonly layers: string[] };

/**
 * The features of `layers` among `features`, in the same order. The array
 * itself when it holds nothing else, which is the case for a single listener.
 */
export function featuresOf(
	features: MapGeoJSONFeature[],
	layers: readonly string[] | undefined
): MapGeoJSONFeature[] {
	if (layers === undefined) return features;
	if (features.every((feature) => layers.includes(feature.layer.id))) return features;
	return features.filter((feature) => layers.includes(feature.layer.id));
}

/** Nothing under the pointer. Never handed out, so never changed. */
const NONE: MapGeoJSONFeature[] = [];

/**
 * Two results of a query name the same feature when they have the same id.
 * Without one, nothing tells two features apart, nor one feature from its
 * own next result.
 */
function sameFeature(a: MapGeoJSONFeature | null, b: MapGeoJSONFeature | null): boolean {
	return a === b || (a !== null && b !== null && a.id !== undefined && a.id === b.id);
}

/** One `hover` key on one feature, kept while any layer hovers that feature. */
type Hold = {
	readonly key: string;
	readonly source: string;
	readonly sourceLayer: string | undefined;
	readonly id: string | number;
	count: number;
	readonly registration: DependentRegistration;
};

/** What the hub follows for one hover layer. */
type LayerRecord = {
	readonly layer: HoverLayer;
	/** Its top-most feature under the pointer, or `null`. */
	feature: MapGeoJSONFeature | null;
	/** The hover state it keeps, if any. */
	held: Hold | undefined;
	/** A feature without an id was reported for it. */
	reported: boolean;
};

export function createPointerHub(options: PointerHubOptions): PointerHub {
	let map: MapLibreMap | null = null;
	const listeners = new Set<PointerListener>();
	/** A set of records, not a map by layer: iterating a map's entries allocates one per layer. */
	const hoverLayers = new Set<LayerRecord>();
	const holds = new Map<string, Hold>();
	/** `undefined` until worked out again, `null` when nobody takes the event. */
	let clickPlan: Plan | null | undefined;
	let movePlan: Plan | null | undefined;
	let unsubscribe: (() => void) | null = null;
	/**
	 * The last pointer was a finger. Browsers emulate mouse events after a
	 * tap, a move to the tapped point among them, with no pointer event of
	 * the mouse before them: hovering on them would leave the tapped feature
	 * hovered until the next tap somewhere else.
	 */
	let touch = false;
	/** What the last pointer move found, until the pointer leaves the map. */
	let lastMove = NONE;
	/** The cursor the hub set on the canvas, and what was there before it. */
	let cursor: string | undefined;
	let restore = '';

	function plan(takes: (listener: PointerListener) => boolean, withLayers: boolean): Plan | null {
		const layers = new Set<string>();
		let any = false;
		if (withLayers) {
			for (const { layer } of hoverLayers) {
				any = true;
				layers.add(layer.id);
			}
		}
		for (const listener of listeners) {
			if (!takes(listener)) continue;
			if (listener.layers === undefined) return { every: true, layers: [] };
			any = true;
			for (const id of listener.layers) layers.add(id);
		}
		return any ? { every: false, layers: [...layers] } : null;
	}

	function query(
		current: MapLibreMap,
		geometry: PointLike | [PointLike, PointLike],
		planned: Plan
	): MapGeoJSONFeature[] {
		if (planned.every) return current.queryRenderedFeatures(geometry);

		// MapLibre answers a query naming a layer that is not in the style with
		// an error and no features at all. A layer is out of the style while a
		// new style loads, and a listener may name one that comes later. The
		// planned list is used as it is unless one is missing.
		let layers = planned.layers;
		for (const id of layers) {
			if (current.getLayer(id) !== undefined) continue;
			layers = layers.filter((other) => current.getLayer(other) !== undefined);
			break;
		}
		return layers.length > 0 ? current.queryRenderedFeatures(geometry, { layers }) : [];
	}

	function onclick(event: MapMouseEvent): void {
		if (!map) return;
		// `??=` would plan again on every click while the plan is `null`.
		if (clickPlan === undefined) clickPlan = plan((listener) => listener.clicks, false);
		if (!clickPlan) return;

		const features = query(map, event.point, clickPlan);
		for (const listener of listeners) if (listener.clicks) listener.click(event, features);
	}

	function hold(source: string, sourceLayer: string | undefined, id: string | number): Hold {
		const key = `${source}\u0000${sourceLayer ?? ''}\u0000${id}`;
		const existing = holds.get(key);
		if (existing) {
			existing.count += 1;
			return existing;
		}

		const target = { source, id, ...(sourceLayer ? { sourceLayer } : {}) };
		const registration = options.registry.addDependent({
			source,
			name: `The hover state of feature "${id}"`,
			apply: (current) => {
				current.setFeatureState(target, { hover: true });
			},
			unapply: (current) => current.removeFeatureState(target, 'hover')
		});
		const created: Hold = { key, source, sourceLayer, id, count: 1, registration };
		holds.set(key, created);
		return created;
	}

	function release(held: Hold): void {
		held.count -= 1;
		if (held.count > 0) return;
		holds.delete(held.key);
		held.registration.unregister();
	}

	/** Holds the hover state the layer's feature needs now, and lets go of the one it held. */
	function keepState(record: LayerRecord): void {
		const { layer } = record;
		const feature = layer.manageState ? record.feature : null;
		const id = feature?.id;
		const { source, sourceLayer } = layer;
		const previous = record.held;

		if (feature && id === undefined && !record.reported) {
			record.reported = true;
			options.report(
				new Error(
					`[maplibrex] Layer "${layer.id}" has manageHoverState, but the feature under the pointer has no id, ` +
						'so it gets no hover state. Give the features ids, or name the property that holds them with promoteId on the source.'
				)
			);
		}

		if (id === undefined || source === undefined) {
			record.held = undefined;
		} else if (
			previous?.id === id &&
			previous.source === source &&
			previous.sourceLayer === sourceLayer
		) {
			return;
		} else {
			// Held before the previous one goes, so a feature both name keeps its state.
			record.held = hold(source, sourceLayer, id);
		}
		if (previous) release(previous);
	}

	/** Moves a layer to its top-most feature among `features`. */
	function follow(record: LayerRecord, features: MapGeoJSONFeature[]): void {
		const { layer } = record;
		let next: MapGeoJSONFeature | null = null;
		for (const feature of features) {
			if (feature.layer.id !== layer.id) continue;
			next = feature;
			break;
		}
		if (!sameFeature(record.feature, next)) {
			record.feature = next;
			layer.hover(next);
		}
		keepState(record);
	}

	/** The cursor of the top-most layer under the pointer that has one. */
	function cursorAt(features: MapGeoJSONFeature[]): string | undefined {
		for (const feature of features) {
			for (const { layer } of hoverLayers) {
				if (layer.cursor !== undefined && layer.id === feature.layer.id) return layer.cursor;
			}
		}
		return undefined;
	}

	function showCursor(next: string | undefined): void {
		if (next === cursor) return;
		if (map) {
			const canvas = map.getCanvas();
			// Whatever was on the canvas before the first hover comes back after
			// the last, so a cursor the app set survives.
			if (cursor === undefined) restore = canvas.style.cursor;
			canvas.style.cursor = next ?? restore;
		}
		cursor = next;
	}

	function leave(): void {
		lastMove = NONE;
		for (const record of hoverLayers) follow(record, NONE);
		showCursor(undefined);
	}

	function onmousemove(event: MapMouseEvent): void {
		if (!map || touch) return;
		if (movePlan === undefined) movePlan = plan((listener) => listener.moves, true);
		if (!movePlan) return;

		const features = query(map, event.point, movePlan);
		lastMove = features;
		for (const record of hoverLayers) follow(record, features);
		showCursor(cursorAt(features));
		for (const listener of listeners) if (listener.moves) listener.move(event, features);
	}

	// MapLibre fires `mouseout` for every element the pointer leaves inside
	// the map as well, such as the canvas for a marker on it.
	function onmouseout(event: MapMouseEvent): void {
		const related = event.originalEvent.relatedTarget;
		if (map && related instanceof Node && map.getCanvasContainer().contains(related)) return;
		leave();
	}

	// Pointer events come before the mouse events they are compatible with,
	// so the last one says whether a mouse event comes from a mouse.
	function onpointer(event: PointerEvent): void {
		touch = event.pointerType === 'touch';
		if (touch && event.type === 'pointerdown') leave();
	}

	function listen(current: MapLibreMap): () => void {
		const container = current.getCanvasContainer();
		const subscriptions: Subscription[] = [
			current.on('click', onclick),
			current.on('mousemove', onmousemove),
			current.on('mouseout', onmouseout)
		];
		container.addEventListener('pointerdown', onpointer);
		container.addEventListener('pointermove', onpointer);

		return () => {
			for (const subscription of subscriptions) subscription.unsubscribe();
			container.removeEventListener('pointerdown', onpointer);
			container.removeEventListener('pointermove', onpointer);
		};
	}

	/** Listens to the map exactly while there is a map and something to tell. */
	function sync(): void {
		const wanted = map !== null && listeners.size + hoverLayers.size > 0;
		if (wanted && !unsubscribe) unsubscribe = listen(map as MapLibreMap);
		if (!wanted && unsubscribe) {
			unsubscribe();
			unsubscribe = null;
			touch = false;
		}
	}

	function invalidate(): void {
		clickPlan = undefined;
		movePlan = undefined;
	}

	return {
		add(listener) {
			listeners.add(listener);
			invalidate();
			sync();

			return {
				update() {
					if (listeners.has(listener)) invalidate();
				},
				remove() {
					if (!listeners.delete(listener)) return;
					invalidate();
					sync();
				}
			};
		},

		// The pointer has not moved since the last move, so what it is over is
		// what that move found: a layer that comes, changes or goes under it
		// shows at once.
		addLayer(layer) {
			const record: LayerRecord = { layer, feature: null, held: undefined, reported: false };
			hoverLayers.add(record);
			invalidate();
			sync();
			follow(record, lastMove);
			showCursor(cursorAt(lastMove));

			return {
				update() {
					if (!hoverLayers.has(record)) return;
					invalidate();
					follow(record, lastMove);
					showCursor(cursorAt(lastMove));
				},
				remove() {
					if (!hoverLayers.delete(record)) return;
					invalidate();
					if (record.held) release(record.held);
					record.held = undefined;
					// A bound `hovered` must not keep a feature of a layer that is gone.
					if (record.feature !== null) {
						record.feature = null;
						layer.hover(null);
					}
					showCursor(cursorAt(lastMove));
					sync();
				}
			};
		},

		// Asked for, not caused by a pointer event: it needs no listening, and
		// queries the layers it is given alone.
		query(box, layers) {
			if (!map) return [];
			const planned: Plan =
				layers === undefined ? { every: true, layers: [] } : { every: false, layers: [...layers] };
			return query(map, [box[0], box[1]], planned);
		},

		start(next) {
			map = next;
			sync();
		},

		// Hover state goes while the map can still take the call, before the
		// registry stops; the canvas goes with the map, so no cursor is put back.
		stop() {
			for (const record of hoverLayers) {
				if (record.held) release(record.held);
				record.held = undefined;
				if (record.feature === null) continue;
				record.feature = null;
				record.layer.hover(null);
			}
			map = null;
			lastMove = NONE;
			cursor = undefined;
			sync();
		}
	};
}
