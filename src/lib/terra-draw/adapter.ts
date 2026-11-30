import type { Map as MapLibreMap } from 'maplibre-gl';
import type { GeoJSONStoreFeatures, TerraDrawChanges, TerraDrawStylingFunction } from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';

/**
 * Terra Draw's MapLibre adapter, made to live through style swaps.
 *
 * The adapter adds three GeoJSON sources and five layers to the style when
 * Terra Draw starts, named `<prefixId>-<geometry>`, and writes every change
 * to the sources in the next animation frame. A style swap, diffed or
 * rebuilt, drops them from the style while Terra Draw holds on to its store,
 * its mode and its listeners, and the adapter knows nothing of it: its next
 * write throws inside the frame callback, and stopping Terra Draw throws on
 * the layers already gone. Stopping and starting it again is no way back
 * either: stopping empties the store and ends a drawing in progress.
 *
 * So the map the adapter is given hands it a source that ignores writes while
 * its own is out of the style, and removes only what is there, and
 * `restore()` adds the sources and layers back, as starting does, and draws
 * every feature again, leaving the store, the mode and the listeners alone.
 */

/** The ids of the sources the adapter adds, one per geometry. */
export function adapterSources(prefix: string): string[] {
	return ['polygon', 'linestring', 'point'].map((geometry) => `${prefix}-${geometry}`);
}

/** The adapter's layers in the style, bottom first: the ones reading its sources. */
export function adapterLayers(map: MapLibreMap, prefix: string): string[] {
	const sources = new Set(adapterSources(prefix));
	return map.getLayersOrder().filter((id) => {
		const layer = map.getLayer(id) as { source?: string } | undefined;
		return layer?.source !== undefined && sources.has(layer.source);
	});
}

/** Moves the adapter's layers directly below `beforeId`, or on top, keeping their order. */
export function moveAdapterLayers(
	map: MapLibreMap,
	prefix: string,
	beforeId: string | undefined
): void {
	for (const id of adapterLayers(map, prefix)) map.moveLayer(id, beforeId);
}

/** `true` when `read` finds something; a removed map's getters throw. */
function present(read: () => unknown): boolean {
	try {
		return read() !== undefined;
	} catch {
		return false;
	}
}

/**
 * The map as the adapter sees it: the real one, but for its own sources while
 * they are out of the style, which take writes and drop them, and removals,
 * which skip what is not there. Every other call goes to the map itself.
 */
function guard(map: MapLibreMap, prefix: string): MapLibreMap {
	const own = new Set(adapterSources(prefix));
	const detached = { setData() {} };

	const overrides: Record<string, unknown> = {
		getSource(id: string) {
			const source = present(() => map.getSource(id)) ? map.getSource(id) : undefined;
			return source ?? (own.has(id) ? detached : undefined);
		},
		removeLayer(id: string) {
			if (present(() => map.getLayer(id))) map.removeLayer(id);
			return map;
		},
		removeSource(id: string) {
			if (present(() => map.getSource(id))) map.removeSource(id);
			return map;
		}
	};

	return new Proxy(map, {
		get(target, key) {
			if (typeof key === 'string' && key in overrides) return overrides[key];
			const value = Reflect.get(target, key, target);
			return typeof value === 'function' ? value.bind(target) : value;
		}
	});
}

type Callbacks = Parameters<TerraDrawMapLibreGLAdapter<MapLibreMap>['register']>[0];

/**
 * The protected members of Terra Draw's base adapter that `restore` uses.
 * They are part of the class adapters extend, but Terra Draw's declarations
 * import their own files without extensions, which TypeScript's NodeNext
 * resolution does not follow, so they are missing from its types there.
 */
type BaseAdapterMembers = {
	_listeners: Array<{ unregister(): void }>;
	_currentModeCallbacks: Callbacks | undefined;
};

export type AdapterOptions = Omit<
	ConstructorParameters<typeof TerraDrawMapLibreGLAdapter<MapLibreMap>>[0],
	'map' | 'renderBelowLayerId'
>;

export class StyleAwareAdapter extends TerraDrawMapLibreGLAdapter<MapLibreMap> {
	/** How Terra Draw last asked for its features to look, for drawing them again. */
	#styling: TerraDrawStylingFunction | undefined;
	readonly #map: MapLibreMap;
	readonly #prefix: string;

	constructor(map: MapLibreMap, options: AdapterOptions = {}) {
		const prefix = options.prefixId ?? 'td';
		// `renderBelowLayerId` stays out: the library places the layers itself.
		super({ ...options, map: guard(map, prefix) });
		this.#map = map;
		this.#prefix = prefix;
	}

	render(changes: TerraDrawChanges, styling: TerraDrawStylingFunction): void {
		this.#styling = styling;
		super.render(changes, styling);
	}

	/**
	 * Puts the sources and layers back in a style that dropped them, and draws
	 * `features`, everything in Terra Draw's store, in them. The listeners on
	 * the canvas are replaced by the same ones, the store and the mode are
	 * left as they are, and Terra Draw is not told it is ready again.
	 */
	restore(features: GeoJSONStoreFeatures[]): void {
		const members = this as unknown as BaseAdapterMembers;
		const callbacks = members._currentModeCallbacks;
		if (!callbacks) return;

		// What a diff left of them, which adding them again would throw on.
		for (const id of adapterLayers(this.#map, this.#prefix)) this.#map.removeLayer(id);
		for (const id of adapterSources(this.#prefix)) {
			if (present(() => this.#map.getSource(id))) this.#map.removeSource(id);
		}

		for (const listener of members._listeners) listener.unregister();
		super.register({ ...callbacks, onReady: undefined });
		members._currentModeCallbacks = callbacks;

		// With nothing created, updated or deleted, the adapter writes every source.
		if (this.#styling) {
			this.render({ created: [], updated: [], deletedIds: [], unchanged: features }, this.#styling);
		}
	}
}
