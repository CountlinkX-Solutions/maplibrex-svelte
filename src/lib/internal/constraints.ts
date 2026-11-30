import type { LngLatBoundsLike, Map as MapLibreMap } from 'maplibre-gl';
import { boundsKey } from './fit.js';

/**
 * The camera limits MapLibre can change at runtime, each with a setter of the
 * same name: `setMinZoom`, `setMaxBounds` and so on. In the order they are
 * applied, apart from a range whose ends have to swap places.
 */
export const CONSTRAINT_KEYS = [
	'minZoom',
	'maxZoom',
	'minPitch',
	'maxPitch',
	'maxBounds',
	'renderWorldCopies'
] as const;

export type ConstraintKey = (typeof CONSTRAINT_KEYS)[number];

/** The camera limits of `<MapLibre>`, any of which may be unset. */
export type Constraints = {
	minZoom?: number;
	maxZoom?: number;
	minPitch?: number;
	maxPitch?: number;
	maxBounds?: LngLatBoundsLike;
	renderWorldCopies?: boolean;
};

/** One setter call, with `undefined` for MapLibre's default. */
export type ConstraintChange = {
	[K in ConstraintKey]: { key: K; value: Constraints[K] };
}[ConstraintKey];

/**
 * What a map was last given for each limit, and which of them a prop gave,
 * which unsetting the prop takes back.
 */
export type ConstraintState = {
	held: Constraints;
	owned: Set<ConstraintKey>;
};

/** The limits among `values` that are given. `null`, which MapLibre takes for its default, is not. */
export function constraintsOf(
	values: { [K in ConstraintKey]?: Constraints[K] | null } | undefined
): Constraints {
	const given: Record<string, unknown> = {};
	for (const key of CONSTRAINT_KEYS) {
		const value = values?.[key];
		if (value !== undefined && value !== null) given[key] = value;
	}
	return given as Constraints;
}

/**
 * Bounds by their corners, since a spread props object or bounds computed
 * from data are a new array each time; the other limits as they are.
 */
export function sameConstraint(key: ConstraintKey, a: unknown, b: unknown): boolean {
	if (key === 'maxBounds') {
		return (
			boundsKey(a as LngLatBoundsLike | undefined) === boundsKey(b as LngLatBoundsLike | undefined)
		);
	}
	return a === b;
}

/**
 * The setter calls that take the map from `state` to `requested`.
 *
 * An unset prop takes its limit back to `initial`, what `options` gave the
 * map, or to MapLibre's default, but only when a prop had set it: a limit no
 * prop ever set is the app's, given through `options` or `bind:map`.
 *
 * MapLibre refuses a minimum above the maximum in force, and a maximum below
 * the minimum, so `live`, the maxima the map has now, decides which end of a
 * range moves first.
 */
export function planConstraintChanges(
	state: ConstraintState,
	requested: Constraints,
	initial: Constraints,
	live: { maxZoom: number; maxPitch: number }
): ConstraintChange[] {
	const changes: ConstraintChange[] = [];

	for (const key of CONSTRAINT_KEYS) {
		const given = requested[key];
		if (given === undefined && !state.owned.has(key)) continue;

		const value = given ?? initial[key];
		if (sameConstraint(key, value, state.held[key])) continue;
		changes.push({ key, value } as ConstraintChange);
	}

	raiseMaximumFirst(changes, 'minZoom', 'maxZoom', live.maxZoom);
	raiseMaximumFirst(changes, 'minPitch', 'maxPitch', live.maxPitch);
	return changes;
}

function raiseMaximumFirst(
	changes: ConstraintChange[],
	min: ConstraintKey,
	max: ConstraintKey,
	liveMax: number
): void {
	const low = changes.findIndex((change) => change.key === min);
	const high = changes.findIndex((change) => change.key === max);
	if (low === -1 || high === -1 || low > high) return;

	// An unset minimum goes back to the lowest MapLibre allows.
	const minimum = changes[low].value as number | undefined;
	if (minimum === undefined || minimum <= liveMax) return;

	const [maximum] = changes.splice(high, 1);
	changes.splice(low, 0, maximum);
}

/** Calls the setter `change` is for. MapLibre throws for a range it refuses. */
export function applyConstraint(map: MapLibreMap, change: ConstraintChange): void {
	switch (change.key) {
		case 'minZoom':
			map.setMinZoom(change.value);
			break;
		case 'maxZoom':
			map.setMaxZoom(change.value);
			break;
		case 'minPitch':
			map.setMinPitch(change.value);
			break;
		case 'maxPitch':
			map.setMaxPitch(change.value);
			break;
		case 'maxBounds':
			map.setMaxBounds(change.value ?? null);
			break;
		case 'renderWorldCopies':
			map.setRenderWorldCopies(change.value);
			break;
	}
}
