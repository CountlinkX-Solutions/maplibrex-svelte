import { describe, expect, it } from 'vitest';
import type { Feature, Point } from 'geojson';
import { applyGeoJSONDiff } from './geojson-diff.js';

/**
 * Issue #84: a diff applied to the app's features in place, as MapLibre's
 * `applySourceDiff` applies it to the source's own copy: removals first,
 * then additions, then updates; an addition with a known id replaces that
 * feature where it is; an update replaces the feature with a changed copy;
 * ids from `promoteId` when one is given. Each feature here is named by its
 * `name` property, so the order of the array reads as a list of names.
 */

function place(
	id: string | number | undefined,
	x = 0,
	properties: Record<string, unknown> = {}
): Feature<Point> {
	return {
		type: 'Feature',
		...(id === undefined ? {} : { id }),
		properties: { name: String(id), ...properties },
		geometry: { type: 'Point', coordinates: [x, 0] }
	};
}

function names(features: Feature[]): unknown[] {
	return features.map((feature) => feature.properties?.name);
}

describe('applyGeoJSONDiff (#84)', () => {
	it('removes features by id and keeps the rest in their order', () => {
		const features = [place(1), place(2), place(3), place(4)];

		applyGeoJSONDiff(features, { remove: [3, 1, 99] }, undefined);

		expect(names(features)).toEqual(['2', '4']);
	});

	it('removes every feature with removeAll, before adding', () => {
		const features = [place(1), place(2)];

		applyGeoJSONDiff(features, { removeAll: true, remove: [1], add: [place(5)] }, undefined);

		expect(names(features)).toEqual(['5']);
	});

	it('appends a feature with a new id, and replaces one with a known id where it is', () => {
		const features = [place(1), place(2), place(3)];
		const replacement = place(2, 9);

		applyGeoJSONDiff(features, { add: [place(4), replacement] }, undefined);

		expect(names(features)).toEqual(['1', '2', '3', '4']);
		expect(features[1]).toBe(replacement);
	});

	it('moves a feature removed and added again in one diff to the end', () => {
		const features = [place(1), place(2), place(3)];

		applyGeoJSONDiff(features, { remove: [1], add: [place(1, 5)] }, undefined);

		expect(names(features)).toEqual(['2', '3', '1']);
	});

	it('skips an added feature without an id', () => {
		const features = [place(1)];

		applyGeoJSONDiff(features, { add: [place(undefined)] }, undefined);

		expect(names(features)).toEqual(['1']);
	});

	it('updates the geometry by replacing the feature with a changed copy', () => {
		const original = place(2, 1, { kind: 'bus' });
		const features = [place(1), original];
		const newGeometry: Point = { type: 'Point', coordinates: [7, 7] };

		applyGeoJSONDiff(features, { update: [{ id: 2, newGeometry }] }, undefined);

		expect(features[1]).not.toBe(original);
		expect(features[1]).toEqual({ ...original, geometry: newGeometry });
		// The feature the app held before is left as it was.
		expect(original.geometry).toEqual({ type: 'Point', coordinates: [1, 0] });
	});

	it('updates the properties: all removed, or some, then the ones added or changed', () => {
		const features = [
			place(1, 0, { a: 1, b: 2 }),
			place(2, 0, { a: 1, b: 2 }),
			{ ...place(3), properties: null }
		];

		applyGeoJSONDiff(
			features,
			{
				update: [
					{ id: 1, removeAllProperties: true, addOrUpdateProperties: [{ key: 'c', value: 3 }] },
					{
						id: 2,
						removeProperties: ['a', 'name'],
						addOrUpdateProperties: [
							{ key: 'b', value: 20 },
							{ key: 'a', value: 10 }
						]
					},
					{ id: 3, addOrUpdateProperties: [{ key: 'c', value: 3 }] }
				]
			},
			undefined
		);

		expect(features.map((feature) => feature.properties)).toEqual([
			{ c: 3 },
			{ b: 20, a: 10 },
			{ c: 3 }
		]);
	});

	it('leaves a feature as it is for an update of an unknown id, or one that changes nothing', () => {
		const first = place(1);
		const features = [first];

		applyGeoJSONDiff(
			features,
			{
				update: [{ id: 1 }, { id: 1, removeProperties: [] }, { id: 9, removeAllProperties: true }]
			},
			undefined
		);

		expect(features).toEqual([place(1)]);
		expect(features[0]).toBe(first);
	});

	it('removes, then adds, then updates, in one diff', () => {
		const features = [place(1), place(2)];
		const newGeometry: Point = { type: 'Point', coordinates: [4, 4] };

		applyGeoJSONDiff(
			features,
			{
				remove: [1],
				add: [place(3)],
				update: [
					{ id: 3, newGeometry },
					{ id: 1, newGeometry }
				]
			},
			undefined
		);

		expect(names(features)).toEqual(['2', '3']);
		expect(features[1].geometry).toBe(newGeometry);
	});

	it('finds features by the promoteId property, not by their id', () => {
		const features = [
			{ ...place('x'), id: 1, properties: { name: 'a', code: 'A' } },
			{ ...place('y'), id: 2, properties: { name: 'b', code: 'B' } }
		];

		applyGeoJSONDiff(
			features,
			{
				remove: ['A', 2],
				add: [{ ...place(undefined), properties: { name: 'c', code: 'C' } }],
				update: [{ id: 'B', addOrUpdateProperties: [{ key: 'seen', value: true }] }]
			},
			'code'
		);

		expect(features.map((feature) => feature.properties)).toEqual([
			{ name: 'b', code: 'B', seen: true },
			{ name: 'c', code: 'C' }
		]);
	});

	it('tells a number id from the same digits as a string', () => {
		const features = [place(1), place('1')];

		applyGeoJSONDiff(features, { remove: ['1'] }, undefined);

		expect(features.map((feature) => feature.id)).toEqual([1]);
	});
});
