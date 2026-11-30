import type { Map as MapLibreMap } from 'maplibre-gl';

/**
 * Removal is always best-effort.
 *
 * Teardown races with two things the component cannot observe: a style swap
 * that already dropped everything the user added, and a map that is being
 * destroyed. Both make a plain `removeLayer`/`removeSource` throw on an entity
 * that is legitimately gone, so absence is the success case, not an error.
 */
export function isStyleAlive(map: MapLibreMap): boolean {
	try {
		return Boolean(map.getStyle());
	} catch {
		return false;
	}
}

/**
 * For layers and sources, being found is the liveness check, and it does not
 * serialise the whole style once per removal as `isStyleAlive` does. MapLibre
 * puts layers and sources in a style only once it has loaded, and a removed
 * map has no style, so one that `getLayer` or `getSource` finds is one that
 * `removeLayer` or `removeSource` takes.
 */
export function removeLayerIfPresent(map: MapLibreMap, layerId: string): void {
	if (map.getLayer(layerId)) map.removeLayer(layerId);
}

export function removeSourceIfPresent(map: MapLibreMap, sourceId: string): void {
	if (map.getSource(sourceId)) map.removeSource(sourceId);
}

/**
 * MapLibre refuses to remove a source that layers still reference. The style
 * registry takes the layers of layer components out before their source, and
 * puts them back after a recreate; what is left here are layers added by hand,
 * which are removed for good. The ids are returned for tests.
 */
export function removeLayersUsingSource(map: MapLibreMap, sourceId: string): string[] {
	const dependents = map
		.getLayersOrder()
		.filter((layerId) => map.getLayer(layerId)?.source === sourceId);

	for (const layerId of dependents) removeLayerIfPresent(map, layerId);

	return dependents;
}

type LooseStyleSetter = (layerId: string, name: string, value: unknown) => unknown;

/**
 * MapLibre types the paint and layout setters against exhaustive property
 * unions, but a component receives its keys as data at runtime. The typed
 * layer wrappers are what keep the consumer-facing surface honest, so the
 * widening is expressed here once instead of at every call site.
 */
export function setPaintProperty(
	map: MapLibreMap,
	layerId: string,
	name: string,
	value: unknown
): void {
	(map.setPaintProperty as unknown as LooseStyleSetter)(layerId, name, value);
}

export function setLayoutProperty(
	map: MapLibreMap,
	layerId: string,
	name: string,
	value: unknown
): void {
	(map.setLayoutProperty as unknown as LooseStyleSetter)(layerId, name, value);
}
