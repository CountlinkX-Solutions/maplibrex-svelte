import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import {
	CanvasSource,
	GeoJSONSource,
	ImageSource,
	RasterDEMTileSource,
	RasterTileSource,
	VectorTileSource,
	type Map as MapLibreMap,
	type Source,
	type StyleSpecification
} from 'maplibre-gl';
import SourceBindingStack from './fixtures/SourceBindingStack.svelte';
import {
	WAIT,
	createEpochProbe,
	createMapErrorLog,
	deferredStyleUrl,
	emptyVectorTiles,
	flatDemTiles,
	pngUrl,
	settle,
	swapStyle
} from './fixtures/lifecycle.js';
import type { ComponentProps } from 'svelte';

/**
 * Issue #34: `bind:source` on the source components holds MapLibre's source
 * instance, for the calls the components do not cover, such as
 * `getClusterExpansionZoom`, without `bind:map` and `map.getSource`. It is
 * `null` until the source is in the style and whenever it is out of it, and
 * it follows each new instance: a recreate and a style swap make one.
 */

type StackProps = ComponentProps<typeof SourceBindingStack>;

const points = {
	type: 'FeatureCollection' as const,
	features: [
		{
			type: 'Feature' as const,
			id: 1,
			properties: {},
			geometry: { type: 'Point' as const, coordinates: [0, 0] }
		}
	]
};

const corners: [[number, number], [number, number], [number, number], [number, number]] = [
	[-10, 10],
	[10, 10],
	[10, -10],
	[-10, -10]
];

const otherStyle: StyleSpecification = {
	version: 8,
	sources: {},
	layers: [{ id: 'other-base', type: 'background', paint: { 'background-color': '#000000' } }]
};

async function mountBinding(props: StackProps) {
	let map: MapLibreMap | null = null;
	const writes: (Source | null)[] = [];
	const probe = createEpochProbe();
	const errors = createMapErrorLog();

	let current: StackProps = {
		...props,
		onwrite: (source) => writes.push(source),
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		},
		onerror: errors.onerror,
		onepoch: probe.onepoch
	};
	const screen = await render(SourceBindingStack, current);
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	await settle();

	const rerender = async (next: Partial<StackProps>) => {
		current = { ...current, ...next };
		await screen.rerender(current);
		await settle();
	};

	return { screen, map: map as unknown as MapLibreMap, writes, rerender, probe, errors };
}

/**
 * The writes to the binding, each told apart by name: `null`, one of the
 * `known` instances, or `'another'`. A failing comparison of two MapLibre
 * sources would print both whole, map included, which takes minutes.
 */
function named(writes: (Source | null)[], known: Record<string, Source | undefined>): string[] {
	return writes.map((value) => {
		if (value === null) return 'null';
		const name = Object.entries(known).find(([, instance]) => instance === value)?.[0];
		return name ?? 'another';
	});
}

describe('bind:source (#34)', () => {
	const canvas = document.createElement('canvas');
	canvas.width = 16;
	canvas.height = 16;

	// Factories: the tile and image URLs are served by schemes a test registers.
	it.each([
		{ kind: 'geojson', props: () => ({ geojson: { data: points } }), type: GeoJSONSource },
		{
			kind: 'vector',
			props: () => ({ vector: { tiles: emptyVectorTiles() } }),
			type: VectorTileSource
		},
		{
			kind: 'raster',
			props: () => ({ raster: { tiles: flatDemTiles(), tileSize: 256 } }),
			type: RasterTileSource
		},
		{
			kind: 'raster-dem',
			props: () => ({
				rasterDem: { tiles: flatDemTiles(), tileSize: 256, encoding: 'mapbox' as const }
			}),
			type: RasterDEMTileSource
		},
		{
			kind: 'image',
			props: () => ({ image: { url: pngUrl(), coordinates: corners } }),
			type: ImageSource
		},
		{
			kind: 'canvas',
			props: () => ({ canvas: { canvas, coordinates: corners, animate: false } }),
			type: CanvasSource
		},
		{
			kind: 'raw Source',
			props: () => ({ raw: { type: 'geojson' as const, data: points } }),
			type: GeoJSONSource
		}
	])('holds the $kind source instance once it is in the style', async ({ props, type }) => {
		const { map, writes, errors } = await mountBinding(props());

		const instance = map.getSource('subject');
		expect(instance instanceof type).toBe(true);
		// Written once, when the source went in: `null` until then.
		expect(named(writes, { instance })).toEqual(['instance']);
		expect(errors.messages()).toEqual([]);
	});

	it('writes nothing while the instance stays, through setData and setClusterOptions', async () => {
		const { map, writes, rerender } = await mountBinding({ geojson: { data: points } });
		const instance = map.getSource('subject');
		const setData = vi.spyOn(instance as GeoJSONSource, 'setData');
		const setClusterOptions = vi.spyOn(instance as GeoJSONSource, 'setClusterOptions');

		await rerender({ geojson: { data: { ...points } } });
		await rerender({ geojson: { data: points } });
		await rerender({ geojson: { data: points, cluster: true, clusterRadius: 30 } });
		// A spread props object replaced by an equal one.
		await rerender({ geojson: { data: points, cluster: true, clusterRadius: 30 } });

		expect(setData).toHaveBeenCalledTimes(2);
		expect(setClusterOptions).toHaveBeenCalledTimes(1);
		expect(named(writes, { instance, current: map.getSource('subject') })).toEqual(['instance']);
	});

	it('follows a recreate to the new instance', async () => {
		const { map, writes, rerender, errors } = await mountBinding({ geojson: { data: points } });
		const before = map.getSource('subject');

		// No setter covers maxzoom, so the source is removed and added again.
		await rerender({ geojson: { data: points, maxzoom: 12 } });

		const after = map.getSource('subject');
		expect(after instanceof GeoJSONSource).toBe(true);
		expect(named(writes, { before, after })).toEqual(['before', 'null', 'after']);
		expect(errors.messages()).toEqual([]);
	});

	it('is null while a recreated source is refused, which takes it out of the style', async () => {
		const { map, writes, rerender, errors } = await mountBinding({ geojson: { data: points } });
		const before = map.getSource('subject');

		// Not a number: MapLibre refuses the new specification.
		await rerender({ geojson: { data: points, buffer: 'wide' as unknown as number } });

		expect(map.getSource('subject')).toBeUndefined();
		expect(named(writes, { before })).toEqual(['before', 'null']);
		expect(errors.messages().join('\n')).toContain('buffer');
	});

	it('follows a style swap to the instance in the new style', async () => {
		const { map, writes, rerender, probe } = await mountBinding({ geojson: { data: points } });
		const before = map.getSource('subject');

		await swapStyle(rerender, probe, otherStyle);

		const after = map.getSource('subject');
		expect(after instanceof GeoJSONSource).toBe(true);
		expect(named(writes, { before, after }).at(-1)).toBe('after');
		expect(named(writes, { before, after })).not.toContain('another');
	});

	it('is null while a rebuilt style loads, and holds the new instance once it has', async () => {
		const { map, writes, probe } = await mountBinding({ geojson: { data: points } });
		const before = map.getSource('subject');
		const next = deferredStyleUrl();
		const epoch = probe.epoch;

		// A rebuild drops the old style at once; the new one is still on its way.
		map.setStyle(next.url, { diff: false });
		await settle();
		expect(named(writes, { before })).toEqual(['before', 'null']);

		next.resolve(otherStyle);
		await vi.waitFor(() => expect(probe.epoch).toBeGreaterThan(epoch), WAIT);
		await settle();

		const after = map.getSource('subject');
		expect(after instanceof GeoJSONSource).toBe(true);
		expect(named(writes, { before, after })).toEqual(['before', 'null', 'after']);
	});

	it('is null once the source unmounts, and again when the map does', async () => {
		const { screen, map, writes, rerender } = await mountBinding({ geojson: { data: points } });
		const first = map.getSource('subject');

		await rerender({ shown: false });
		await rerender({ shown: true });
		const second = map.getSource('subject');
		expect(named(writes, { first, second })).toEqual(['first', 'null', 'second']);

		screen.unmount();
		await settle();
		expect(named(writes, { first, second })).toEqual(['first', 'null', 'second', 'null']);
	});
});
