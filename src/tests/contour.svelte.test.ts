import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import mlcontour from 'maplibre-contour';
import { Map as MapLibreMap } from 'maplibre-gl';
import type { GeoJSONFeature, StyleSpecification } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import ContourStack from './fixtures/ContourStack.svelte';
import { rampTileDataUrl, serveDemTiles } from './fixtures/dem-tiles.js';
import { createMapErrorLog, WAIT } from './fixtures/lifecycle.js';

/**
 * `<ContourProtocol>` from `maplibrex-svelte/contour` against a real map and
 * the real `maplibre-contour`, reading DEM tiles generated in the browser:
 * on the page through a stub of `fetch`, or in maplibre-contour's worker
 * from a `data:` URL. Every tile is a ramp from 0 m to 1000 m.
 */

type StackProps = Omit<ComponentProps<typeof ContourStack>, 'onmapready' | 'onerror'>;

/** Lines every 100 m, every fifth one major. */
const THRESHOLDS = { 0: [100, 500] };

async function mount(props: StackProps) {
	let map: MapLibreMap | null = null;
	const errors = createMapErrorLog();

	const screen = await render(ContourStack, {
		...props,
		onerror: errors.onerror,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);

	return { screen, map: map as unknown as MapLibreMap, errors };
}

/** The tile URL template the style holds for source `id`. */
function tilesOf(map: MapLibreMap, id: string): string {
	const source = map.getStyle().sources[id] as { tiles?: string[] } | undefined;
	return source?.tiles?.[0] ?? '';
}

/** Waits for the raster-dem source `dem` to be in the style with its tiles loaded. */
async function demLoaded(map: MapLibreMap) {
	await vi.waitFor(() => {
		// Asked about a source not in the style, MapLibre fires an error.
		expect(map.getSource('dem')).toBeDefined();
		expect(map.isSourceLoaded('dem')).toBe(true);
	}, WAIT);
}

/** The contour features loaded in source `id`, from its layer `sourceLayer`. */
function contours(map: MapLibreMap, sourceLayer = 'contours', id = 'contours') {
	return map.querySourceFeatures(id, { sourceLayer });
}

/** Waits for contour features to load, and returns them. */
async function contoursDrawn(map: MapLibreMap, sourceLayer = 'contours', id = 'contours') {
	let found: GeoJSONFeature[] = [];
	await vi.waitFor(() => {
		found = contours(map, sourceLayer, id);
		expect(found.length).toBeGreaterThan(0);
	}, WAIT);
	return found;
}

/**
 * Waits for every contour tile in view to have loaded: once one has, others
 * may still be drawing, and asking for the DEM tiles they are drawn from.
 */
async function contoursSettled(map: MapLibreMap, id = 'contours') {
	await vi.waitFor(() => {
		expect(map.getSource(id)).toBeDefined();
		expect(map.isSourceLoaded(id)).toBe(true);
	}, WAIT);
}

const elevationsOf = (features: GeoJSONFeature[], key = 'ele') =>
	features.map((feature) => feature.properties[key] as number);

/**
 * MapLibre keeps protocols in a global registry with no getter, so the
 * honest proof that a scheme is gone is a map that can no longer read it.
 */
async function expectSchemeGone(tiles: string) {
	const container = document.createElement('div');
	container.style.cssText = 'width: 200px; height: 200px';
	document.body.appendChild(container);

	const style: StyleSpecification = { version: 8, sources: {}, layers: [] };
	const map = new MapLibreMap({ container, style, center: [0, 0], zoom: 2 });
	await map.once('load');

	const failure = new Promise<unknown>((resolve) => {
		map.once('error', (event) => resolve(event.error));
	});
	map.addSource('orphan', { type: 'vector', tiles: [tiles] });
	map.addLayer({ id: 'orphan', type: 'line', source: 'orphan', 'source-layer': 'contours' });
	await expect(failure).resolves.toBeDefined();

	map.remove();
	container.remove();
}

/** maplibre-contour 0.2.0 added `sparse`; 0.1.1, the floor, ignores it. */
const sparseSupported =
	new mlcontour.LocalDemManager({
		demUrlPattern: '',
		cacheSize: 1,
		encoding: 'terrarium',
		maxzoom: 1,
		timeoutMs: 1,
		sparse: true
	}).sparse === true;

describe('<ContourProtocol>', () => {
	it.each(['inside', 'around'] as const)(
		'draws contour lines from the DEM tiles, placed %s the map',
		async (placement) => {
			const dem = serveDemTiles({ host: `placed-${placement}.test` });
			const { screen, map, errors } = await mount({
				placement,
				url: dem.url,
				maxzoom: 3,
				worker: false,
				thresholds: THRESHOLDS
			});

			const features = await contoursDrawn(map);
			const elevations = elevationsOf(features);

			expect(elevations).toEqual(expect.arrayContaining([100, 500, 900]));
			expect(elevations.every((elevation) => elevation % 100 === 0)).toBe(true);
			expect(features.filter((feature) => feature.properties.level === 1).length).toBeGreaterThan(
				0
			);
			expect(
				features.every(
					(feature) => feature.properties.level === (feature.properties.ele % 500 === 0 ? 1 : 0)
				)
			).toBe(true);
			expect(errors.messages()).toEqual([]);

			await screen.unmount();
		}
	);

	it('serves a raster-dem source from the same DEM tiles, fetching each tile once for both', async () => {
		const dem = serveDemTiles({ host: 'shared.test' });
		const { screen, map, errors } = await mount({
			url: dem.url,
			maxzoom: 3,
			worker: false,
			thresholds: THRESHOLDS
		});

		await contoursDrawn(map);
		await demLoaded(map);

		expect(tilesOf(map, 'dem')).toMatch(/^dem\d*-shared:\/\/\{z\}\/\{x\}\/\{y\}$/);
		expect(dem.requests.length).toBeGreaterThan(0);
		expect(new Set(dem.requests).size).toBe(dem.requests.length);
		expect(errors.messages()).toEqual([]);

		await screen.unmount();
	});

	it('reads DEM tiles in the mapbox encoding', async () => {
		const dem = serveDemTiles({ host: 'mapbox.test', encoding: 'mapbox' });
		const { screen, map, errors } = await mount({
			url: dem.url,
			encoding: 'mapbox',
			maxzoom: 3,
			worker: false,
			thresholds: THRESHOLDS
		});

		const elevations = elevationsOf(await contoursDrawn(map));

		expect(elevations).toEqual(expect.arrayContaining([100, 500, 900]));
		expect(Math.max(...elevations)).toBeLessThanOrEqual(1000);
		expect(errors.messages()).toEqual([]);

		await screen.unmount();
	});

	it('hands its children a new contour URL when an option changes, and keeps the DEM source', async () => {
		const dem = serveDemTiles({ host: 'options.test' });
		const { screen, map } = await mount({
			url: dem.url,
			maxzoom: 3,
			worker: false,
			thresholds: THRESHOLDS
		});
		await contoursDrawn(map);
		await demLoaded(map);
		// Every DEM tile asked for, so the count below is final (#97).
		await contoursSettled(map);
		const before = { dem: tilesOf(map, 'dem'), contours: tilesOf(map, 'contours') };
		const fetched = dem.requests.length;

		await screen.rerender({ thresholds: { 0: [250] } });

		await vi.waitFor(() => {
			const elevations = elevationsOf(contours(map));
			expect(elevations).toContain(250);
			expect(elevations.every((elevation) => elevation % 250 === 0)).toBe(true);
		}, WAIT);
		expect(tilesOf(map, 'contours')).not.toBe(before.contours);
		expect(tilesOf(map, 'dem')).toBe(before.dem);
		// The DEM tiles come from the cache of the same source.
		expect(dem.requests).toHaveLength(fetched);

		await screen.unmount();
	});

	// #97: MapLibre reloads a tile that is still loading when the tile URL
	// changes by parsing again what the old URL gave, once that arrives. The
	// DEM answers are held until the option has changed, so a contour tile is
	// loading then; every line must still come from the new options. Longer
	// than the wait, so that a failure shows the lines drawn.
	it(
		'draws every contour tile with the new options when an option changes while tiles load',
		{ timeout: 30_000 },
		async () => {
			const dem = serveDemTiles({ host: 'mid-load.test', held: true });
			const { screen, map, errors } = await mount({
				url: dem.url,
				maxzoom: 3,
				worker: false,
				thresholds: THRESHOLDS,
				hillshade: false
			});
			// Only contour tiles ask for DEM tiles here: one is loading.
			await vi.waitFor(() => expect(dem.requests.length).toBeGreaterThan(0), WAIT);

			await screen.rerender({ thresholds: { 0: [250] } });
			dem.release();

			/** The elevations drawn that the new options do not draw, each once. */
			const stale = () => [
				...new Set(elevationsOf(contours(map)).filter((elevation) => elevation % 250 !== 0))
			];

			// A tile that was loading shows the old lines for a moment: until the
			// URL has been set once more and the tile has loaded again.
			await vi.waitFor(() => {
				expect(elevationsOf(contours(map))).toContain(250);
				expect(stale()).toEqual([]);
			}, WAIT);
			// And no old line comes back once nothing loads.
			await contoursSettled(map);
			expect(stale()).toEqual([]);
			expect(errors.messages()).toEqual([]);

			await screen.unmount();
		}
	);

	it('names the layer and the keys of the contour tiles, and scales the elevation', async () => {
		const dem = serveDemTiles({ host: 'keys.test' });
		const { screen, map, errors } = await mount({
			url: dem.url,
			maxzoom: 3,
			worker: false,
			thresholds: { 0: [200, 1000] },
			multiplier: 2,
			contourLayer: 'isolines',
			elevationKey: 'height',
			levelKey: 'rank'
		});

		const features = await contoursDrawn(map, 'isolines');
		const heights = elevationsOf(features, 'height');

		// Twice the metres: the ramp now tops out at 2000.
		expect(heights).toEqual(expect.arrayContaining([200, 1000, 1800]));
		expect(features.some((feature) => feature.properties.rank === 1)).toBe(true);
		expect(features.every((feature) => feature.properties.ele === undefined)).toBe(true);
		expect(errors.messages()).toEqual([]);

		await screen.unmount();
	});

	it('reads another DEM through a new source when its URL changes, and removes the schemes of the old', async () => {
		const first = serveDemTiles({ host: 'first.test' });
		const second = serveDemTiles({ host: 'second.test' });
		const { screen, map, errors } = await mount({
			url: first.url,
			maxzoom: 3,
			worker: false,
			thresholds: THRESHOLDS
		});
		await contoursDrawn(map);
		const before = { dem: tilesOf(map, 'dem'), contours: tilesOf(map, 'contours') };

		await screen.rerender({ url: second.url });

		await vi.waitFor(() => {
			expect(second.requests.length).toBeGreaterThan(0);
			expect(contours(map).length).toBeGreaterThan(0);
		}, WAIT);
		expect(tilesOf(map, 'dem')).not.toBe(before.dem);
		expect(tilesOf(map, 'contours')).not.toBe(before.contours);
		expect(errors.messages()).toEqual([]);
		await expectSchemeGone(before.contours);

		await screen.unmount();
	});

	it('shares one DEM source between instances with the same DEM, until the last unmounts', async () => {
		const dem = serveDemTiles({ host: 'two.test' });
		const props = { url: dem.url, maxzoom: 3, worker: false, thresholds: THRESHOLDS };
		const first = await mount(props);
		const second = await mount({ ...props, thresholds: { 0: [250] } });
		await contoursDrawn(first.map);
		await contoursDrawn(second.map);

		expect(tilesOf(second.map, 'dem')).toBe(tilesOf(first.map, 'dem'));
		expect(new Set(dem.requests).size).toBe(dem.requests.length);

		await first.screen.unmount();
		// The second map still reads the schemes: a source added now loads.
		const kept = tilesOf(second.map, 'contours');
		second.map.addSource('later', { type: 'vector', tiles: [kept] });
		second.map.addLayer({ id: 'later', type: 'line', source: 'later', 'source-layer': 'contours' });
		await contoursDrawn(second.map, 'contours', 'later');
		expect(second.errors.messages()).toEqual([]);

		await second.screen.unmount();
		await expectSchemeGone(kept);
	});

	// maplibre-contour before 0.1.1 handed the cached tile's buffer out again
	// after MapLibre had moved it to its worker: the second map got nothing.
	it('draws a contour tile asked for again from the cache', async () => {
		const dem = serveDemTiles({ host: 'cached.test' });
		const props = { url: dem.url, maxzoom: 3, worker: false, thresholds: THRESHOLDS };
		const first = await mount(props);
		await contoursDrawn(first.map);
		const second = await mount(props);

		const elevations = elevationsOf(await contoursDrawn(second.map));

		expect(tilesOf(second.map, 'contours')).toBe(tilesOf(first.map, 'contours'));
		expect(elevations).toEqual(expect.arrayContaining([100, 500, 900]));
		expect(second.errors.messages()).toEqual([]);

		await first.screen.unmount();
		await second.screen.unmount();
	});

	it('starts afresh when mounted again after the last instance unmounted', async () => {
		const dem = serveDemTiles({ host: 'again.test' });
		const props = { url: dem.url, maxzoom: 3, worker: false, thresholds: THRESHOLDS };
		const before = await mount(props);
		await contoursDrawn(before.map);
		const old = tilesOf(before.map, 'contours');
		await before.screen.unmount();

		const again = await mount(props);

		await contoursDrawn(again.map);
		expect(tilesOf(again.map, 'contours')).not.toBe(old);
		expect(again.errors.messages()).toEqual([]);

		await again.screen.unmount();
	});

	it('removes its schemes when it unmounts inside a map that stays', async () => {
		const dem = serveDemTiles({ host: 'hidden.test' });
		const { screen, map } = await mount({
			url: dem.url,
			maxzoom: 3,
			worker: false,
			thresholds: THRESHOLDS
		});
		await contoursDrawn(map);
		const tiles = tilesOf(map, 'contours');

		await screen.rerender({ show: false });

		await vi.waitFor(() => expect(map.getSource('contours')).toBeUndefined(), WAIT);
		await expectSchemeGone(tiles);

		await screen.unmount();
	});

	it("reads the DEM tiles in maplibre-contour's worker by default", async () => {
		const { screen, map, errors } = await mount({
			// A data: URL has no placeholders: every tile is the same ramp.
			url: await rampTileDataUrl(),
			maxzoom: 3,
			thresholds: THRESHOLDS
		});

		const elevations = elevationsOf(await contoursDrawn(map));

		expect(elevations).toEqual(expect.arrayContaining([100, 500, 900]));
		expect(errors.messages()).toEqual([]);

		await screen.unmount();
	});

	it.skipIf(!sparseSupported)(
		'draws contours from a lower zoom where a sparse DEM has no tile, from maplibre-contour 0.2.0',
		async () => {
			const dem = serveDemTiles({ host: 'sparse.test', missingAbove: 1 });
			const { screen, map, errors } = await mount({
				url: dem.url,
				maxzoom: 3,
				sparse: true,
				worker: false,
				hillshade: false,
				thresholds: THRESHOLDS
			});

			await contoursDrawn(map);
			// Asked for zoom 2, answered with a 404, drawn from zoom 1.
			expect(dem.requests.some((url) => /\/2\/\d+\/\d+\.png$/.test(url))).toBe(true);
			expect(errors.messages()).toEqual([]);

			await screen.unmount();
		}
	);
});
