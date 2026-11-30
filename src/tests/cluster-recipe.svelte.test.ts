import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Feature, FeatureCollection, Point } from 'geojson';
import type { LngLatLike, Map as MapLibreMap } from 'maplibre-gl';
import ClusterStack from './fixtures/ClusterStack.svelte';
import { WAIT, createMapErrorLog, settle } from './fixtures/lifecycle.js';
import { clickMouse, waitForRendered } from './fixtures/pointer.js';

/**
 * Issue #34: the cluster recipe of the docs works as written. A click on a
 * cluster, taken by `<FeatureEvents>`, reaches `getClusterExpansionZoom` and
 * `getClusterLeaves` through `bind:source`, and the camera moves there
 * through the bound camera props, with no `bind:map`.
 */

function place(id: number, coordinates: [number, number]): Feature<Point> {
	return { type: 'Feature', id, properties: {}, geometry: { type: 'Point', coordinates } };
}

// Four points around [0, 0], so close that they cluster at zoom 2 with the
// cluster drawn at their centre, and one far from them that stays alone.
const data: FeatureCollection<Point> = {
	type: 'FeatureCollection',
	features: [
		place(1, [-0.5, 0]),
		place(2, [0.5, 0]),
		place(3, [0, 0.5]),
		place(4, [0, -0.5]),
		place(5, [30, 20])
	]
};

type Expansion = { zoom: number; leaves: Feature[]; center: LngLatLike };

describe('the cluster recipe (#34)', () => {
	it('zooms into a clicked cluster and lists its points, without bind:map', async () => {
		let map: MapLibreMap | null = null;
		let expansion: Expansion | null = null;
		const errors = createMapErrorLog();

		await render(ClusterStack, {
			data,
			onmap: (instance: MapLibreMap) => {
				map = instance;
			},
			onexpand: (value) => {
				expansion = value;
			},
			onerror: errors.onerror
		});
		await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
		const ready = map as unknown as MapLibreMap;
		await waitForRendered(ready, [['clusters', [0, 0]]]);
		await settle();

		clickMouse(ready, [0, 0]);
		await vi.waitFor(() => expect(expansion).not.toBeNull(), WAIT);
		await settle();

		const found = expansion as unknown as Expansion;
		expect(found.zoom).toBeGreaterThan(2);
		expect(found.leaves.map((leaf) => leaf.id).sort()).toEqual([1, 2, 3, 4]);
		// The camera props are written back within CAMERA_EPSILON (1e-6) of the
		// map, so the camera is compared to five places.
		expect(ready.getZoom()).toBeCloseTo(found.zoom, 5);
		const [lng, lat] = found.center as [number, number];
		expect(ready.getCenter().lng).toBeCloseTo(lng, 5);
		expect(ready.getCenter().lat).toBeCloseTo(lat, 5);
		expect(errors.messages()).toEqual([]);
	});
});
