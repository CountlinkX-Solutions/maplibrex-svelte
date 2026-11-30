import type { GeoJSONFeatureId, GeoJSONSourceDiff } from 'maplibre-gl';

/**
 * Applies a GeoJSON source diff to an app's features in place, the way
 * MapLibre applies it to the source's own copy of the data
 * (`applySourceDiff` in maplibre-gl), so the two hold the same features in
 * the same order afterwards: removals first, then additions, then updates.
 *
 * MapLibre keeps that copy in a `Map` from id to feature, and the array
 * follows its order: an added feature with an unknown id goes to the end,
 * one with a known id replaces that feature where it is, and a feature
 * removed and added again in one diff ends up last. An update replaces the
 * feature with a changed copy, so a feature object the app or MapLibre
 * still holds is never changed. A feature is found by the property
 * `promoteId` names when it is given, and by its `id` otherwise; one
 * without either is never found, and an added one is skipped, as MapLibre
 * skips it.
 */
export function applyGeoJSONDiff(
	features: GeoJSON.Feature[],
	diff: GeoJSONSourceDiff,
	promoteId: string | undefined
): void {
	const idOf = (feature: GeoJSON.Feature): GeoJSONFeatureId | undefined =>
		(promoteId ? feature.properties?.[promoteId] : feature.id) ?? undefined;

	if (diff.removeAll) {
		features.splice(0, features.length);
	} else if (diff.remove?.length) {
		const removed = new Set<unknown>(diff.remove);
		let kept = 0;
		for (const feature of features) {
			const id = idOf(feature);
			if (id !== undefined && removed.has(id)) continue;
			if (features[kept] !== feature) features[kept] = feature;
			kept += 1;
		}
		features.splice(kept);
	}

	if (!diff.add?.length && !diff.update?.length) return;

	// Where each id is: the first feature with it, as a collection MapLibre
	// accepts a diff for has each id once.
	const index = new Map<GeoJSONFeatureId, number>();
	features.forEach((feature, at) => {
		const id = idOf(feature);
		if (id !== undefined && !index.has(id)) index.set(id, at);
	});

	for (const feature of diff.add ?? []) {
		const id = idOf(feature);
		if (id === undefined) continue;
		const at = index.get(id);
		if (at === undefined) {
			index.set(id, features.length);
			features.push(feature);
		} else {
			features[at] = feature;
		}
	}

	for (const update of diff.update ?? []) {
		const at = index.get(update.id);
		if (at === undefined) continue;

		const changesProperties =
			update.removeAllProperties ||
			(update.removeProperties?.length ?? 0) > 0 ||
			(update.addOrUpdateProperties?.length ?? 0) > 0;
		if (!update.newGeometry && !changesProperties) continue;

		const changed = { ...features[at] };
		if (update.newGeometry) changed.geometry = update.newGeometry;
		if (changesProperties) {
			const properties: Record<string, unknown> = update.removeAllProperties
				? {}
				: { ...changed.properties };
			for (const key of update.removeProperties ?? []) delete properties[key];
			for (const { key, value } of update.addOrUpdateProperties ?? []) properties[key] = value;
			changed.properties = properties;
		}
		features[at] = changed;
	}
}
