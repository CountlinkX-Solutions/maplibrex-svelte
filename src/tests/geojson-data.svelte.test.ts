import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Feature, Point } from 'geojson';
import type { GeoJSONSource, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import GeoJSONDataStack, {
	type DataControls,
	type Places
} from './fixtures/GeoJSONDataStack.svelte';
import {
	WAIT,
	createEpochProbe,
	createMapErrorLog,
	settle,
	swapStyle
} from './fixtures/lifecycle.js';
import type { ComponentProps } from 'svelte';

/**
 * Issue #19: what reaches the map when GeoJSON data changes.
 *
 * `data` is compared by reference: a new object is sent with `setData`, and
 * a change made in place, on `$state` data too, is not sent at all. For a
 * large collection, `updateData` on the instance from `bind:source` sends
 * only a diff. The library does not see a diff, so the next time it sends
 * `data`, after a recreate or a style swap, the map shows `data` as it is
 * then: a diff that `data` does not hold is gone, and one also applied to
 * `data` in place stays. MapLibre keeps the data it was given and reads it
 * to tell which tiles to draw again, so the change goes into `data` once
 * `updateData` has resolved.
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
	const ids = map.querySourceFeatures('subject').map((feature) => feature.id);
	return [...new Set(ids)].sort();
}

/** Where the map draws feature `id`, in whole degrees, once per place. */
function placesOf(map: MapLibreMap, id: number): string[] {
	const places = map
		.querySourceFeatures('subject')
		.filter((feature) => feature.id === id)
		.map((feature) => (feature.geometry as Point).coordinates.map(Math.round).join(','));
	return [...new Set(places)].sort();
}

/** Points the map shows: those on their own, and those each cluster counts. */
function pointsOnMap(map: MapLibreMap): number {
	const clusters = new Map<unknown, number>();
	const singles = new Set<unknown>();
	for (const feature of map.querySourceFeatures('subject')) {
		if (feature.properties.cluster) {
			clusters.set(feature.properties.cluster_id, feature.properties.point_count);
		} else singles.add(feature.id ?? feature.properties.id);
	}
	return [...clusters.values()].reduce((sum, count) => sum + count, singles.size);
}

const otherStyle: StyleSpecification = {
	version: 8,
	sources: {},
	layers: [{ id: 'other-base', type: 'background', paint: { 'background-color': '#000000' } }]
};

async function mountData(props: Partial<StackProps> = {}) {
	let map: MapLibreMap | null = null;
	let controls: DataControls | null = null;
	const errors = createMapErrorLog();
	const probe = createEpochProbe();

	let current: StackProps = {
		initial: INITIAL,
		...props,
		oncontrols: (value: DataControls) => {
			controls = value;
		},
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		},
		onerror: errors.onerror,
		onepoch: probe.onepoch
	};
	const screen = await render(GeoJSONDataStack, current);
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	const ready = map as unknown as MapLibreMap;
	await vi.waitFor(
		() => expect(pointsOnMap(ready)).toBe(props.initial?.features.length ?? 2),
		WAIT
	);

	const rerender = async (next: Partial<StackProps>) => {
		current = { ...current, ...next };
		await screen.rerender(current);
		await settle();
	};

	return {
		map: ready,
		controls: controls as unknown as DataControls,
		rerender,
		errors,
		probe
	};
}

/** What would send data to the map: a new source, or new data for this one. */
function spyOnSends(map: MapLibreMap) {
	const source = map.getSource<GeoJSONSource>('subject') as GeoJSONSource;
	return { addSource: vi.spyOn(map, 'addSource'), setData: vi.spyOn(source, 'setData') };
}

describe('GeoJSON data changed in place (#19)', () => {
	it.each([
		{ kind: '$state', raw: false },
		{ kind: '$state.raw', raw: true }
	])(
		'does not reach the map when a feature is pushed onto $kind data, also when the source renders again',
		async ({ raw }) => {
			const { map, controls, rerender } = await mountData({ raw });
			const sends = spyOnSends(map);

			controls.data.features.push(place(3, ELSEWHERE));
			await settle();
			// Every prop read again, as by a replaced spread props object.
			await rerender({});

			expect(sends.setData).not.toHaveBeenCalled();
			expect(sends.addSource).not.toHaveBeenCalled();
			expect(idsOnMap(map)).toEqual([1, 2]);
		}
	);

	it('reaches the map when the data is replaced, with one setData', async () => {
		const { map, controls } = await mountData();
		const sends = spyOnSends(map);

		controls.replace({ ...INITIAL, features: [...INITIAL.features, place(3, ELSEWHERE)] });
		await settle();

		await vi.waitFor(() => expect(idsOnMap(map)).toEqual([1, 2, 3]), WAIT);
		expect(sends.setData).toHaveBeenCalledTimes(1);
		expect(sends.addSource).not.toHaveBeenCalled();
	});
});

describe('incremental updates through bind:source (#19)', () => {
	it('applies a diff with updateData, without sending the collection again', async () => {
		const { map, controls, errors } = await mountData();
		const sends = spyOnSends(map);

		await controls.source?.updateData({ remove: [1], add: [place(3, ELSEWHERE)] });

		await vi.waitFor(() => expect(idsOnMap(map)).toEqual([2, 3]), WAIT);
		expect(sends.setData).not.toHaveBeenCalled();
		expect(sends.addSource).not.toHaveBeenCalled();
		expect(errors.messages()).toEqual([]);
	});

	it('loses a diff that data does not hold once the library sends data again', async () => {
		const { map, controls, rerender } = await mountData();

		await controls.source?.updateData({ add: [place(3, ELSEWHERE)] });
		await vi.waitFor(() => expect(idsOnMap(map)).toEqual([1, 2, 3]), WAIT);

		// No setter covers maxzoom: the source is added again, from `data`.
		await rerender({ options: { maxzoom: 12 } });

		await vi.waitFor(() => expect(idsOnMap(map)).toEqual([1, 2]), WAIT);
	});

	it.each([
		{ kind: '$state', raw: false },
		{ kind: '$state.raw', raw: true }
	])(
		'keeps a diff applied to $kind data in place once it resolved, through a recreate and a style swap',
		async ({ raw }) => {
			const { map, controls, rerender, probe, errors } = await mountData({ raw });
			const newGeometry: Point = { type: 'Point', coordinates: [-100, 40] };
			const added = place(3, ELSEWHERE);

			await controls.source?.updateData({
				remove: [1],
				add: [added],
				update: [{ id: 2, newGeometry }]
			});
			const { features } = controls.data;
			features.splice(
				features.findIndex((feature) => feature.id === 1),
				1
			);
			features.push(added);
			const moved = features.find((feature) => feature.id === 2);
			if (moved) moved.geometry = newGeometry;

			const expected = { ids: [2, 3], moved: ['-100,40'] };
			const read = () => ({ ids: idsOnMap(map), moved: placesOf(map, 2) });
			await vi.waitFor(() => expect(read()).toEqual(expected), WAIT);

			await rerender({ options: { maxzoom: 12 } });
			await vi.waitFor(() => expect(read()).toEqual(expected), WAIT);

			await swapStyle(rerender, probe, otherStyle);
			await vi.waitFor(() => expect(read()).toEqual(expected), WAIT);
			expect(errors.messages()).toEqual([]);
		}
	);

	// What the order above avoids, and the docs explain: MapLibre reads the
	// data it was given to tell which tiles a diff touches, and a feature
	// already moved there is not redrawn where it was.
	it('leaves a feature drawn at its old place too when data changed in place before updateData', async () => {
		const { map, controls } = await mountData({ raw: true });
		const newGeometry: Point = { type: 'Point', coordinates: ELSEWHERE };

		const feature = controls.data.features.find((candidate) => candidate.id === 1);
		if (feature) feature.geometry = newGeometry;
		await controls.source?.updateData({ update: [{ id: 1, newGeometry }] });

		await vi.waitFor(() => expect(placesOf(map, 1)).toContain('60,30'), WAIT);
		await settle();
		expect(placesOf(map, 1)).toEqual(['-60,-30', '60,30']);
	});

	it('needs an id on every feature: without one, MapLibre reports the diff through onerror', async () => {
		const { controls, errors } = await mountData({ initial: withoutIds(INITIAL) });

		await controls.source?.updateData({ add: [place(3, ELSEWHERE)] });

		await vi.waitFor(
			() => expect(errors.messages().join('\n')).toContain('not compatible with updateData'),
			WAIT
		);
	});

	it('takes the ids from promoteId instead', async () => {
		const { map, controls, errors } = await mountData({
			initial: withoutIds(INITIAL),
			options: { promoteId: 'id' }
		});

		await controls.source?.updateData({ remove: [1] });

		await vi.waitFor(() => expect(idsOnMap(map)).toEqual([2]), WAIT);
		expect(errors.messages()).toEqual([]);
	});

	it('regroups the clusters of a clustered source', async () => {
		const { map, controls, errors } = await mountData({
			options: { cluster: true, clusterRadius: 50 }
		});
		expect(map.querySourceFeatures('subject').some((f) => f.properties.cluster)).toBe(false);

		// Next to feature 1, close enough to cluster with it at this zoom.
		await controls.source?.updateData({ add: [place(3, [-59, -29])] });

		await vi.waitFor(() => {
			const clusters = map.querySourceFeatures('subject').filter((f) => f.properties.cluster);
			expect(clusters.map((f) => f.properties.point_count)).toContain(2);
		}, WAIT);
		expect(pointsOnMap(map)).toBe(3);
		expect(errors.messages()).toEqual([]);
	});
});
