import type { LngLatBoundsLike } from 'maplibre-gl';
import { toLngLatTuple } from './camera.js';

/**
 * The corners of `bounds` as one string, the same for every shape MapLibre
 * accepts: bounds computed from data are a new array on every update, and
 * only a change of corners is a change. `null` for no bounds.
 */
export function boundsKey(bounds: LngLatBoundsLike | undefined): string | null {
	if (bounds === undefined) return null;
	// An `LngLatBounds` instance, read without importing the class, which this
	// module would otherwise load MapLibre for.
	if (!Array.isArray(bounds)) return bounds.toArray().flat().join(',');
	if (bounds.length === 4) return bounds.join(',');

	const [southWest, northEast] = bounds;
	return [...(toLngLatTuple(southWest) ?? []), ...(toLngLatTuple(northEast) ?? [])].join(',');
}
