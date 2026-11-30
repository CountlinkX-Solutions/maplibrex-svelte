import { describe, expect, it } from 'vitest';
import type { GeoJSONFeature } from 'maplibre-gl';
import { selectMarkers, type MarkerEntry, type SelectOptions } from './feature-markers.js';

/**
 * Issue #41: which features of a source `<FeatureMarkers>` draws a marker
 * for, from what `querySourceFeatures` returns. The stand-in projection puts
 * a degree at 10 pixels, with [0, 0] at the top left of a 100 x 50 map.
 */

function feature(
	id: string | number | undefined,
	lng: number,
	lat: number,
	properties: Record<string, unknown> = {}
): GeoJSONFeature {
	return {
		type: 'Feature',
		id,
		geometry: { type: 'Point', coordinates: [lng, lat] },
		properties
	} as unknown as GeoJSONFeature;
}

function cluster(clusterId: number, count: number, lng: number, lat: number) {
	return feature(clusterId, lng, lat, {
		cluster: true,
		cluster_id: clusterId,
		point_count: count
	});
}

function options(overrides: Partial<SelectOptions> = {}): SelectOptions {
	return {
		project: ([lng, lat]) => ({ x: lng * 10, y: lat * 10 }),
		width: 100,
		height: 50,
		margin: 0,
		limit: Infinity,
		features: true,
		clusters: true,
		previous: new Map(),
		...overrides
	};
}

const keys = (entries: MarkerEntry[]) => entries.map((entry) => entry.key);

describe('selectMarkers (#41)', () => {
	it('gives each feature in view one entry, at its point, keyed by its id', () => {
		const { entries, unkeyed } = selectMarkers(
			[feature(1, 1, 1), feature('a', 5, 2), feature(1, 1, 1)],
			options()
		);

		expect(keys(entries)).toEqual(['feature:1', 'feature:a']);
		expect(entries[1].lngLat).toEqual([5, 2]);
		expect(entries[1].count).toBeUndefined();
		expect(unkeyed).toBe(0);
	});

	it('leaves out features outside the view and its margin', () => {
		const features = [feature(1, -1, 1), feature(2, 11, 1), feature(3, 5, 6), feature(4, 5, 4)];

		expect(keys(selectMarkers(features, options()).entries)).toEqual(['feature:4']);
		expect(keys(selectMarkers(features, options({ margin: 15 })).entries)).toEqual([
			'feature:1',
			'feature:2',
			'feature:3',
			'feature:4'
		]);
	});

	it('keys clusters by cluster_id apart from features, with their count', () => {
		const { entries } = selectMarkers([cluster(7, 12, 2, 2), feature(7, 3, 3)], options());

		expect(keys(entries)).toEqual(['cluster:7', 'feature:7']);
		expect(entries[0].count).toBe(12);
	});

	it('leaves out clusters, or features, when there is no snippet for them', () => {
		const features = [cluster(7, 12, 2, 2), feature(1, 3, 3)];

		expect(keys(selectMarkers(features, options({ clusters: false })).entries)).toEqual([
			'feature:1'
		]);
		expect(keys(selectMarkers(features, options({ features: false })).entries)).toEqual([
			'cluster:7'
		]);
	});

	it('counts the features without a key and leaves them out, and keys by key when given', () => {
		const features = [feature(undefined, 1, 1, { name: 'a' }), feature(undefined, 2, 2, {})];

		expect(selectMarkers(features, options())).toEqual({ entries: [], unkeyed: 2 });
		const keyed = selectMarkers(
			features,
			options({ key: (found) => found.properties.name as string | undefined })
		);
		expect(keys(keyed.entries)).toEqual(['feature:a']);
		expect(keyed.unkeyed).toBe(1);
	});

	it('leaves out what is not a point', () => {
		const line = {
			type: 'Feature',
			id: 9,
			geometry: {
				type: 'LineString',
				coordinates: [
					[1, 1],
					[2, 2]
				]
			},
			properties: {}
		} as unknown as GeoJSONFeature;

		expect(selectMarkers([line], options())).toEqual({ entries: [], unkeyed: 0 });
	});

	it('keeps the limit, with the features closest to the centre of the map', () => {
		const features = [feature(1, 0, 0), feature(2, 5, 2), feature(3, 9, 4), feature(4, 4, 3)];

		expect(keys(selectMarkers(features, options({ limit: 2 })).entries).sort()).toEqual([
			'feature:2',
			'feature:4'
		]);
		expect(selectMarkers(features, options({ limit: 0 })).entries).toEqual([]);
	});

	it('hands back the entry of the last update while its feature is unchanged', () => {
		const first = selectMarkers([feature(1, 1, 1, { name: 'a' })], options()).entries;
		const previous = new Map(first.map((entry) => [entry.key, entry]));

		const same = selectMarkers([feature(1, 1, 1, { name: 'a' })], options({ previous }));
		const moved = selectMarkers([feature(1, 2, 1, { name: 'a' })], options({ previous }));
		const renamed = selectMarkers([feature(1, 1, 1, { name: 'b' })], options({ previous }));

		expect(same.entries[0] === first[0]).toBe(true);
		expect(moved.entries[0] === first[0]).toBe(false);
		expect(moved.entries[0].lngLat).toEqual([2, 1]);
		expect(renamed.entries[0] === first[0]).toBe(false);
	});
});
