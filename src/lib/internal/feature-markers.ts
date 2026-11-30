import type { GeoJSONFeature } from 'maplibre-gl';

/**
 * Which features of a source `<FeatureMarkers>` draws a marker for, worked
 * out from what `querySourceFeatures` returns: every tile in use, so a
 * feature more than once (a point near a tile edge is in the buffer of the
 * next tile too, and a parent tile shows while its children load) and
 * features well outside the view.
 */

/** A feature, or a cluster, that gets a marker. */
export type MarkerEntry = {
	/** Stable across updates: `cluster:<cluster_id>`, or `feature:<id>`. */
	readonly key: string;
	readonly feature: GeoJSONFeature;
	readonly lngLat: readonly [number, number];
	/** The number of points of a cluster; `undefined` for a feature. */
	readonly count: number | undefined;
};

export type SelectOptions = {
	/** The screen point of a coordinate, in CSS pixels from the map's top left. */
	project(lngLat: [number, number]): { x: number; y: number };
	/** The map's size in CSS pixels. */
	width: number;
	height: number;
	/** How far outside the map, in pixels, a point still counts as in view. */
	margin: number;
	/** The most markers; past it, those closest to the centre of the map. */
	limit: number;
	/** Draw features that are not clusters, and clusters. */
	features: boolean;
	clusters: boolean;
	/** The key of a feature; unset, its id. */
	key?: (feature: GeoJSONFeature) => string | number | null | undefined;
	/** The entries of the last update, by key: an unchanged one is handed back as it was. */
	previous: ReadonlyMap<string, MarkerEntry>;
};

export type Selection = {
	entries: MarkerEntry[];
	/** Features that were left out because they have no key. */
	unkeyed: number;
};

function isCluster(feature: GeoJSONFeature): boolean {
	return feature.properties.cluster === true;
}

function keyOf(feature: GeoJSONFeature, options: SelectOptions): string | undefined {
	if (isCluster(feature)) return `cluster:${feature.properties.cluster_id}`;
	const key = options.key ? options.key(feature) : feature.id;
	return key === undefined || key === null ? undefined : `feature:${key}`;
}

function sameProperties(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
	const keys = Object.keys(a);
	if (keys.length !== Object.keys(b).length) return false;
	return keys.every((key) => Object.is(a[key], b[key]));
}

export function selectMarkers(
	features: readonly GeoJSONFeature[],
	options: SelectOptions
): Selection {
	const { width, height, margin, previous } = options;
	const seen = new Set<string>();
	const placed: Array<{ entry: MarkerEntry; distance: number }> = [];
	let unkeyed = 0;

	for (const feature of features) {
		const cluster = isCluster(feature);
		if (cluster ? !options.clusters : !options.features) continue;
		if (feature.geometry.type !== 'Point') continue;

		const key = keyOf(feature, options);
		if (key === undefined) {
			unkeyed += 1;
			continue;
		}
		if (seen.has(key)) continue;
		seen.add(key);

		const [lng, lat] = feature.geometry.coordinates;
		const { x, y } = options.project([lng, lat]);
		if (x < -margin || y < -margin || x > width + margin || y > height + margin) continue;

		const before = previous.get(key);
		const entry =
			before &&
			before.lngLat[0] === lng &&
			before.lngLat[1] === lat &&
			sameProperties(before.feature.properties, feature.properties)
				? before
				: {
						key,
						feature,
						lngLat: [lng, lat] as const,
						count: cluster ? Number(feature.properties.point_count) : undefined
					};
		placed.push({ entry, distance: (x - width / 2) ** 2 + (y - height / 2) ** 2 });
	}

	if (placed.length > options.limit) {
		placed.sort((a, b) => a.distance - b.distance);
		placed.length = Math.max(0, options.limit);
	}
	return { entries: placed.map(({ entry }) => entry), unkeyed };
}
