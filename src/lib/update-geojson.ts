import { ErrorEvent, type GeoJSONSource, type GeoJSONSourceDiff } from 'maplibre-gl';
import { applyGeoJSONDiff } from './internal/geojson-diff.js';

/**
 * The `promoteId` of the source each collection was last updated through,
 * for the updates made while no source is there to read it from.
 */
const promoteIds = new WeakMap<object, string | undefined>();

/** The property MapLibre reads feature ids from in a diff: `promoteId` when it is a string. */
function promoteIdOf(source: GeoJSONSource): string | undefined {
	return typeof source.promoteId === 'string' ? source.promoteId : undefined;
}

/**
 * Sends `diff` to the map with the source's `updateData` and, once MapLibre
 * has applied it, applies the same diff to `data`, the collection the
 * `<GeoJSONSource>` was given, in place. The two then hold the same
 * features in the same order, and since `data` keeps its reference the
 * library does not send it again; when it does, after a recreate or a style
 * swap, the change is in it.
 *
 * `data` is changed only after MapLibre has read it: a feature moved there
 * first stays drawn at its old place too. Features are found the way
 * MapLibre finds them, by the property the source's `promoteId` names, or by
 * their `id`, and an update replaces a feature with a changed copy, so a
 * feature object held elsewhere is not changed.
 *
 * Resolves to `true` once both are changed. Resolves to `false`, with `data`
 * untouched, when MapLibre reports an error while it applies the diff, such
 * as features without ids; that error goes to the map's `onerror`, as does
 * the reason of an `updateData` that rejects.
 *
 * With `source` `null`, as from `bind:source` while the source is out of the
 * style, the diff goes to `data` alone, which the library sends whole when it
 * adds the source again. Features are then found by the `promoteId` of the
 * last source `data` was updated through.
 *
 * MapLibre does not say which update an error belongs to: when calls on one
 * source overlap, an error reported while one of them is applied makes each
 * of them resolve to `false`. Await each call before the next to keep them
 * apart, or put several changes in one diff.
 */
export async function updateGeoJSON(
	source: GeoJSONSource | null | undefined,
	data: GeoJSON.FeatureCollection,
	diff: GeoJSONSourceDiff
): Promise<boolean> {
	if (!source) {
		applyGeoJSONDiff(data.features, diff, promoteIds.get(data));
		return true;
	}

	const promoteId = promoteIdOf(source);
	promoteIds.set(data, promoteId);

	// MapLibre reports a diff it cannot apply as an `error` event of the
	// source, which reaches the map's, and resolves the promise all the same.
	let reported = false;
	const subscription = source.on('error', () => {
		reported = true;
	});
	let rejection: unknown;
	let rejected = false;
	try {
		await source.updateData(diff);
	} catch (reason) {
		rejected = true;
		rejection = reason;
	} finally {
		subscription.unsubscribe();
	}

	if (rejected) {
		const error = rejection instanceof Error ? rejection : new Error(String(rejection));
		source.fire(new ErrorEvent(error));
		return false;
	}
	if (reported) return false;

	applyGeoJSONDiff(data.features, diff, promoteId);
	return true;
}
