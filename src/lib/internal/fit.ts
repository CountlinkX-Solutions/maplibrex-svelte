import type { LngLatBoundsLike, PaddingOptions } from 'maplibre-gl';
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

/**
 * Whether the MapLibre `version` is `major.minor` or later, for an option
 * added inside the peer range. A prerelease counts as its release.
 */
export function maplibreAtLeast(version: string, major: number, minor: number): boolean {
	const [installedMajor, installedMinor] = version.split(/[.-]/).map(Number);
	if (installedMajor !== major) return installedMajor > major;
	return installedMinor >= minor;
}

const SIDES = ['top', 'bottom', 'left', 'right'] as const;

/** A padding with every side given. */
type Sides = Record<(typeof SIDES)[number], number>;

/** Every side of a fit `padding`, a missing side being 0, as MapLibre reads it. */
export function paddingOptions(padding: number | Partial<PaddingOptions> | undefined): Sides {
	const result = { top: 0, bottom: 0, left: 0, right: 0 };
	for (const side of SIDES) {
		result[side] = typeof padding === 'number' ? padding : (padding?.[side] ?? 0);
	}
	return result;
}

/**
 * The padding that, added to the map's, comes to `padding`. MapLibre before
 * 6.12 only adds the fit padding to the map's, so this is how a fit frames the
 * bounds within `padding` alone there, as `absolutePadding` does from 6.12. A
 * side can come out negative, which MapLibre's arithmetic takes as it is.
 */
export function additivePadding(
	padding: number | Partial<PaddingOptions> | undefined,
	mapPadding: PaddingOptions
): Sides {
	const wanted = paddingOptions(padding);
	for (const side of SIDES) wanted[side] -= mapPadding[side] ?? 0;
	return wanted;
}
