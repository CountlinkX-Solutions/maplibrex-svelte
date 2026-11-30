import type {
	Map as MapLibreMap,
	MapGeoJSONFeature,
	MapMouseEvent,
	PointLike,
	Subscription
} from 'maplibre-gl';

/**
 * The pointer hub: one per `<MapLibre>`, the single place that asks MapLibre
 * which features are under the pointer, for every component that wants to
 * know.
 *
 * MapLibre's layer-scoped events query the rendered features once per
 * listener, so N interested layers cost N queries on every pointer move. The
 * hub queries once per pointer event, for all the layers its listeners read
 * together, and hands each listener its share. It listens to the map only
 * while something listens to it, and queries only for the events someone
 * takes.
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

export interface PointerRegistration {
	/** What the listener reads or takes has changed. */
	update(): void;
	remove(): void;
}

export interface PointerHub {
	add(listener: PointerListener): PointerRegistration;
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

export function createPointerHub(): PointerHub {
	let map: MapLibreMap | null = null;
	const listeners = new Set<PointerListener>();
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

	function plan(takes: (listener: PointerListener) => boolean): Plan | null {
		const layers = new Set<string>();
		let any = false;
		for (const listener of listeners) {
			if (!takes(listener)) continue;
			if (listener.layers === undefined) return { every: true, layers: [] };
			any = true;
			for (const id of listener.layers) layers.add(id);
		}
		return any ? { every: false, layers: [...layers] } : null;
	}

	function query(current: MapLibreMap, point: PointLike, planned: Plan): MapGeoJSONFeature[] {
		if (planned.every) return current.queryRenderedFeatures(point);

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
		return layers.length > 0 ? current.queryRenderedFeatures(point, { layers }) : [];
	}

	function onclick(event: MapMouseEvent): void {
		if (!map) return;
		clickPlan ??= plan((listener) => listener.clicks);
		if (!clickPlan) return;

		const features = query(map, event.point, clickPlan);
		for (const listener of listeners) if (listener.clicks) listener.click(event, features);
	}

	function onmousemove(event: MapMouseEvent): void {
		if (!map || touch) return;
		movePlan ??= plan((listener) => listener.moves);
		if (!movePlan) return;

		const features = query(map, event.point, movePlan);
		for (const listener of listeners) if (listener.moves) listener.move(event, features);
	}

	// Pointer events come before the mouse events they are compatible with,
	// so the last one says whether a mouse event comes from a mouse.
	function onpointer(event: PointerEvent): void {
		touch = event.pointerType === 'touch';
	}

	function listen(current: MapLibreMap): () => void {
		const container = current.getCanvasContainer();
		const subscriptions: Subscription[] = [
			current.on('click', onclick),
			current.on('mousemove', onmousemove)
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
		const wanted = map !== null && listeners.size > 0;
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

		start(next) {
			map = next;
			sync();
		},

		stop() {
			map = null;
			sync();
		}
	};
}
