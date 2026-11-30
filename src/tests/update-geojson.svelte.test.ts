import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Feature, Point } from 'geojson';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import { updateGeoJSON } from '#lib/index.js';
import GeoJSONDataStack, {
	type DataControls,
	type Places
} from './fixtures/GeoJSONDataStack.svelte';
import { WAIT, createMapErrorLog, settle } from './fixtures/lifecycle.js';

/**
 * Issue #84: `updateGeoJSON(source, data, diff)` sends a diff to the map
 * with `updateData` and, once MapLibre has applied it, applies the same
 * diff to the app's collection in place, so the two cannot get out of step:
 * the collection is never changed before MapLibre has read it, which would
 * leave a moved feature drawn at its old place too. A diff MapLibre refuses,
 * or an `updateData` that rejects, leaves the collection as it was, reaches
 * the map's `onerror`, and resolves to `false`.
 */

type StackProps = ComponentProps<typeof GeoJSONDataStack>;

function place(id: number, coordinates: [number, number]): Feature<Point> {
	return { type: 'Feature', id, properties: { id }, geometry: { type: 'Point', coordinates } };
}

/** The same points with their id in their properties alone, where `promoteId` can find it. */
function withoutIds(places: Places): Places {
	return {
		type: 'FeatureCollection',
		features: places.features.map(({ type, properties, geometry }) => ({
			type,
			properties,
			geometry
		}))
	};
}

const INITIAL: Places = {
	type: 'FeatureCollection',
	// Away from the tile edges at zoom 1, so each point is in one tile.
	features: [place(1, [-60, -30]), place(2, [100, -40])]
};

const ELSEWHERE: [number, number] = [60, 30];

/** The ids of the features the map has tiled, read from the worker's tiles, sorted. */
function idsOnMap(map: MapLibreMap): unknown[] {
	return [...new Set(map.querySourceFeatures('subject').map((feature) => feature.id))].sort();
}

/** Where the map draws feature `id`, in whole degrees, once per place. */
function placesOf(map: MapLibreMap, id: number): string[] {
	const places = map
		.querySourceFeatures('subject')
		.filter((feature) => feature.id === id)
		.map((feature) => (feature.geometry as Point).coordinates.map(Math.round).join(','));
	return [...new Set(places)].sort();
}

/** The points the map has tiled, each once, told apart by the id in their properties. */
function pointsOnMap(map: MapLibreMap): number {
	return new Set(map.querySourceFeatures('subject').map((feature) => feature.properties.id)).size;
}

/** A plain copy, which compares the collection and MapLibre's data by content and order. */
function plain(value: unknown): unknown {
	return JSON.parse(JSON.stringify(value));
}

/** MapLibre's own copy of the source's data, which a diff changes. */
async function mapData(source: GeoJSONSource | null): Promise<unknown> {
	return plain(await source?.getData());
}

async function mountData(props: Partial<StackProps> = {}) {
	let map: MapLibreMap | null = null;
	let controls: DataControls | null = null;
	const errors = createMapErrorLog();

	let current: StackProps = {
		initial: INITIAL,
		...props,
		oncontrols: (value: DataControls) => {
			controls = value;
		},
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		},
		onerror: errors.onerror
	};
	const screen = await render(GeoJSONDataStack, current);
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	const ready = map as unknown as MapLibreMap;
	await vi.waitFor(() => expect(pointsOnMap(ready)).toBe(2), WAIT);

	const rerender = async (next: Partial<StackProps>) => {
		current = { ...current, ...next };
		await screen.rerender(current);
		await settle();
	};

	return { map: ready, controls: controls as unknown as DataControls, rerender, errors };
}

/** What would send the whole collection: a new source, or `setData`. */
function spyOnSends(map: MapLibreMap) {
	const source = map.getSource<GeoJSONSource>('subject') as GeoJSONSource;
	return { addSource: vi.spyOn(map, 'addSource'), setData: vi.spyOn(source, 'setData') };
}

describe('updateGeoJSON (#84)', () => {
	it.each([
		{ kind: '$state', raw: false },
		{ kind: '$state.raw', raw: true }
	])('adds, updates and removes, leaving the map and $kind data equal', async ({ raw }) => {
		const { map, controls, errors } = await mountData({ raw });
		const sends = spyOnSends(map);
		const { source, data } = controls;
		const newGeometry: Point = { type: 'Point', coordinates: [-100, 40] };

		expect(await updateGeoJSON(source, data, { add: [place(3, ELSEWHERE)] })).toBe(true);
		expect(data.features.map((feature) => feature.id)).toEqual([1, 2, 3]);
		expect(await mapData(source)).toEqual(plain(data));

		expect(await updateGeoJSON(source, data, { update: [{ id: 1, newGeometry }] })).toBe(true);
		expect(data.features[0].geometry).toEqual(newGeometry);
		expect(await mapData(source)).toEqual(plain(data));

		expect(await updateGeoJSON(source, data, { remove: [2] })).toBe(true);
		expect(data.features.map((feature) => feature.id)).toEqual([1, 3]);
		expect(await mapData(source)).toEqual(plain(data));

		await vi.waitFor(() => expect(idsOnMap(map)).toEqual([1, 3]), WAIT);
		await vi.waitFor(() => expect(placesOf(map, 1)).toEqual(['-100,40']), WAIT);
		expect(sends.setData).not.toHaveBeenCalled();
		expect(sends.addSource).not.toHaveBeenCalled();
		expect(errors.messages()).toEqual([]);
	});

	it('changes the collection only once MapLibre has applied the diff, so a moved feature is drawn once', async () => {
		const { map, controls } = await mountData({ raw: true });
		const { source, data } = controls;
		const before = JSON.stringify(data);
		const seen: string[] = [];
		const send = source!.updateData.bind(source);
		vi.spyOn(source!, 'updateData').mockImplementation((diff) => {
			seen.push(JSON.stringify(data));
			return send(diff);
		});

		const newGeometry: Point = { type: 'Point', coordinates: ELSEWHERE };
		await updateGeoJSON(source, data, { update: [{ id: 1, newGeometry }] });

		expect(seen).toEqual([before]);
		await vi.waitFor(() => expect(placesOf(map, 1)).toContain('60,30'), WAIT);
		await settle();
		expect(placesOf(map, 1)).toEqual(['60,30']);
	});

	it('applies overlapping calls in the order they were made', async () => {
		const { controls, errors } = await mountData({ raw: true });
		const { source, data } = controls;
		const newGeometry: Point = { type: 'Point', coordinates: [-100, 40] };

		// Not awaited one by one: MapLibre queues, and may merge, the later two.
		const results = await Promise.all([
			updateGeoJSON(source, data, { add: [place(3, ELSEWHERE)] }),
			updateGeoJSON(source, data, { update: [{ id: 3, newGeometry }] }),
			updateGeoJSON(source, data, { remove: [1] })
		]);

		expect(results).toEqual([true, true, true]);
		expect(data.features.map((feature) => feature.id)).toEqual([2, 3]);
		expect(data.features[1].geometry).toEqual(newGeometry);
		expect(await mapData(source)).toEqual(plain(data));
		expect(errors.messages()).toEqual([]);
	});

	it('finds features by the promoteId of the source', async () => {
		const { map, controls, errors } = await mountData({
			initial: withoutIds(INITIAL),
			options: { promoteId: 'id' }
		});
		const { source, data } = controls;

		const applied = await updateGeoJSON(source, data, {
			remove: [1],
			update: [{ id: 2, addOrUpdateProperties: [{ key: 'seen', value: true }] }]
		});

		expect(applied).toBe(true);
		expect(data.features.map((feature) => feature.properties)).toEqual([{ id: 2, seen: true }]);
		expect(await mapData(source)).toEqual(plain(data));
		await vi.waitFor(() => expect(idsOnMap(map)).toEqual([2]), WAIT);
		expect(errors.messages()).toEqual([]);
	});

	it('leaves the collection as it was when MapLibre refuses the diff, which reaches onerror', async () => {
		// No ids and no promoteId: MapLibre cannot apply a diff.
		const { map, controls, errors } = await mountData({ initial: withoutIds(INITIAL) });
		const { source, data } = controls;
		const before = plain(data);
		const features = [...data.features];

		const applied = await updateGeoJSON(source, data, { add: [place(3, ELSEWHERE)] });

		expect(applied).toBe(false);
		expect(plain(data)).toEqual(before);
		expect(data.features).toEqual(features);
		expect(errors.messages().join('\n')).toContain('not compatible with updateData');
		await settle();
		expect(pointsOnMap(map)).toBe(2);
	});

	it('leaves the collection as it was when updateData rejects, and hands the reason to onerror', async () => {
		const { controls, errors } = await mountData();
		const { source, data } = controls;
		const before = plain(data);
		vi.spyOn(source!, 'updateData').mockRejectedValueOnce(new Error('refused by the test'));

		const applied = await updateGeoJSON(source, data, { remove: [1] });

		expect(applied).toBe(false);
		expect(plain(data)).toEqual(before);
		expect(errors.messages()).toEqual(['refused by the test']);
	});

	it('applies the diff to the collection alone while there is no source, and the map shows it once the source is added again', async () => {
		const { map, controls, rerender, errors } = await mountData();
		const { data } = controls;

		expect(await updateGeoJSON(null, data, { add: [place(3, ELSEWHERE)] })).toBe(true);
		expect(data.features.map((feature) => feature.id)).toEqual([1, 2, 3]);

		// No setter covers maxzoom: the source is added again, from the data.
		await rerender({ options: { maxzoom: 12 } });
		await vi.waitFor(() => expect(idsOnMap(map)).toEqual([1, 2, 3]), WAIT);
		expect(errors.messages()).toEqual([]);
	});

	it('finds features by the promoteId of the last source it saw while there is none', async () => {
		const { map, controls, rerender } = await mountData({
			initial: withoutIds(INITIAL),
			options: { promoteId: 'id' }
		});
		const { data } = controls;
		const newGeometry: Point = { type: 'Point', coordinates: ELSEWHERE };

		await updateGeoJSON(controls.source, data, { remove: [1] });
		expect(await updateGeoJSON(null, data, { update: [{ id: 2, newGeometry }] })).toBe(true);
		expect(data.features.map((feature) => feature.geometry)).toEqual([newGeometry]);

		await rerender({ options: { promoteId: 'id', maxzoom: 12 } });
		await vi.waitFor(() => expect(placesOf(map, 2)).toEqual(['60,30']), WAIT);
	});
});
