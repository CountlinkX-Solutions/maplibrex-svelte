import { getContext, hasContext, setContext } from 'svelte';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import type { PointerHub } from './internal/pointer.js';
import type { StyleRegistry } from './internal/registry.js';

const MAP_CONTEXT = Symbol.for('maplibrex.map');
const SOURCE_CONTEXT = Symbol.for('maplibrex.source');
const MARKER_CONTEXT = Symbol.for('maplibrex.marker');
const REGISTRY_CONTEXT = Symbol.for('maplibrex.registry');
const POINTER_CONTEXT = Symbol.for('maplibrex.pointer');
const LAYER_CONTEXT = Symbol.for('maplibrex.layer');
const REPORT_CONTEXT = Symbol.for('maplibrex.report');

/**
 * What every descendant of `<MapLibre>` needs in order to touch the map safely.
 *
 * Properties are declared readonly and are backed by getters over `$state`, so
 * consumers read them inside `$effect` and re-run when the map appears, becomes
 * usable, or swaps its style.
 */
export interface MapContext {
	/** The live instance, or `null` before mount and after teardown. */
	readonly map: MapLibreMap | null;
	/**
	 * `true` from the map's first `load` until the map is removed. It stays
	 * `true` while a new style loads or after one failed to, when the style
	 * takes no sources, layers or setters: code that adds them by hand waits
	 * for `styleEpoch` to move on after a swap.
	 */
	readonly ready: boolean;
	/**
	 * Increments on every completed style load, including a style swap. A swap
	 * drops everything added to the previous style; sources, layers, terrain,
	 * feature state and the other style components are put back by the
	 * library, and anything a descendant adds by hand can track this to add
	 * it again.
	 */
	readonly styleEpoch: number;
}

/** Lets a nested `<Layer>` inherit the id of its enclosing source component. */
export interface SourceContext {
	readonly id: string;
	/**
	 * Increments when the source is recreated.
	 *
	 * @deprecated The library no longer reads it. To act on a recreated
	 * source, read the instance from `bind:source` on the source component,
	 * which changes with each recreate. Will be removed before 1.0.
	 */
	readonly epoch: number;
}

/** Lets a nested `<Popup>` attach itself to its enclosing `<Marker>`. */
export interface MarkerContext {
	readonly marker: Marker | null;
}

/** Internal, not exported from the package: what `<MapLibre>` gives its descendants. */
export function provideMapContext(context: MapContext): MapContext {
	return setContext(MAP_CONTEXT, context);
}

/**
 * @deprecated A map context built by hand is not enough for sources, layers
 * and the other style components, which need the registry only `<MapLibre>`
 * creates and throw without it. Will be removed before 1.0.
 */
export function setMapContext(context: MapContext): MapContext {
	return provideMapContext(context);
}

/**
 * @throws if used outside a `<MapLibre>` subtree, which is a wiring mistake
 * rather than a runtime condition worth handling.
 */
export function getMapContext(): MapContext {
	if (!hasContext(MAP_CONTEXT)) {
		throw new Error('[maplibrex] This component must be rendered inside <MapLibre>.');
	}
	return getContext<MapContext>(MAP_CONTEXT);
}

/** Internal, not exported from the package: what a source component gives the layers inside it. */
export function provideSourceContext(context: SourceContext): SourceContext {
	return setContext(SOURCE_CONTEXT, context);
}

/**
 * @deprecated Set by the source components for the layers inside them; give
 * a layer elsewhere its source with the `source` prop. Will be removed
 * before 1.0.
 */
export function setSourceContext(context: SourceContext): SourceContext {
	return provideSourceContext(context);
}

/** Returns `null` when the component is not nested inside a source. */
export function getSourceContext(): SourceContext | null {
	return hasContext(SOURCE_CONTEXT) ? getContext<SourceContext>(SOURCE_CONTEXT) : null;
}

/**
 * Internal, not exported from the package: the registry `<MapLibre>` creates
 * for its map, through which sources, layers, terrain and feature state reach
 * the style.
 */
export function setStyleRegistry(registry: StyleRegistry): StyleRegistry {
	return setContext(REGISTRY_CONTEXT, registry);
}

/** @throws outside a `<MapLibre>` subtree, like {@link getMapContext}. */
export function getStyleRegistry(): StyleRegistry {
	if (!hasContext(REGISTRY_CONTEXT)) {
		throw new Error('[maplibrex] This component must be rendered inside <MapLibre>.');
	}
	return getContext<StyleRegistry>(REGISTRY_CONTEXT);
}

/**
 * Internal, not exported from the package: the pointer hub `<MapLibre>`
 * creates for its map, which queries the features under the pointer once
 * for every component that reads them.
 */
export function setPointerHub(hub: PointerHub): PointerHub {
	return setContext(POINTER_CONTEXT, hub);
}

/** @throws outside a `<MapLibre>` subtree, like {@link getMapContext}. */
export function getPointerHub(): PointerHub {
	if (!hasContext(POINTER_CONTEXT)) {
		throw new Error('[maplibrex] This component must be rendered inside <MapLibre>.');
	}
	return getContext<PointerHub>(POINTER_CONTEXT);
}

/**
 * Internal, not exported from the package: where `<MapLibre>` sends the
 * problems the library finds in the tree, which reach the map's `onerror`.
 */
export function provideReporter(report: (error: Error) => void): (error: Error) => void {
	return setContext(REPORT_CONTEXT, report);
}

/**
 * Internal: reports a problem through the enclosing `<MapLibre>`, to its
 * `onerror`, or with `console.warn` for a component outside any map, such as
 * a `<Protocol>` placed above it.
 */
export function getReporter(): (error: Error) => void {
	if (hasContext(REPORT_CONTEXT)) return getContext<(error: Error) => void>(REPORT_CONTEXT);
	return (error) => console.warn(error);
}

/** Internal: lets what is nested in a layer component read the layer's id. */
export interface LayerContext {
	readonly id: string;
}

export function setLayerContext(context: LayerContext): LayerContext {
	return setContext(LAYER_CONTEXT, context);
}

/** Returns `null` when the component is not nested inside a layer. */
export function getLayerContext(): LayerContext | null {
	return hasContext(LAYER_CONTEXT) ? getContext<LayerContext>(LAYER_CONTEXT) : null;
}

/** Internal, not exported from the package: what `<Marker>` gives a `<Popup>` inside it. */
export function provideMarkerContext(context: MarkerContext): MarkerContext {
	return setContext(MARKER_CONTEXT, context);
}

/**
 * @deprecated Set by `<Marker>` for a `<Popup>` inside it; a popup elsewhere
 * takes `lngLat`. Will be removed before 1.0.
 */
export function setMarkerContext(context: MarkerContext): MarkerContext {
	return provideMarkerContext(context);
}

/** Returns `null` when the component is not nested inside a marker. */
export function getMarkerContext(): MarkerContext | null {
	return hasContext(MARKER_CONTEXT) ? getContext<MarkerContext>(MARKER_CONTEXT) : null;
}
