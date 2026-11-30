import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { LngLatLike, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import {
	TerraDrawLineStringMode,
	TerraDrawPointMode,
	TerraDrawPolygonMode,
	TerraDrawSelectMode,
	type GeoJSONStoreFeatures,
	type TerraDraw as Draw
} from 'terra-draw';
import TerraDrawStack, { type TerraDrawControls } from './fixtures/TerraDrawStack.svelte';
import {
	WAIT,
	captureUncaughtErrors,
	createEpochProbe,
	createMapErrorLog,
	deferredStyleUrl,
	settle,
	swapStyle
} from './fixtures/lifecycle.js';
import { clickPointer, movePointer } from './fixtures/pointer.js';

/**
 * `<TerraDraw>` from `maplibrex-svelte/terra-draw` against a real map and the
 * real Terra Draw with its MapLibre adapter. Drawing goes through pointer
 * events dispatched on the map's canvas, which Terra Draw listens to, and a
 * drawing is found where it is drawn with `queryRenderedFeatures` on Terra
 * Draw's layers. Nothing is fetched: the styles are inline.
 */

type StackProps = Omit<
	ComponentProps<typeof TerraDrawStack>,
	'onmapready' | 'onerror' | 'onepoch' | 'oncontrols' | 'ondraw' | 'onmode' | 'onfeatures'
>;

/** Terra Draw's layers, bottom first, and its sources, with the default `td` prefix. */
const TD = ['td-polygon', 'td-polygon-outline', 'td-linestring', 'td-point', 'td-point-marker'];
const TD_SOURCES = ['td-polygon', 'td-linestring', 'td-point'];

const styleB: StyleSpecification = {
	version: 8,
	sources: {},
	layers: [{ id: 'base-b', type: 'background', paint: { 'background-color': '#000000' } }]
};

/** Fresh mode instances: Terra Draw takes a mode instance once. */
function createModes() {
	return [
		new TerraDrawSelectMode({
			flags: {
				point: { feature: { draggable: true } },
				polygon: { feature: { draggable: true, coordinates: { draggable: true } } }
			}
		}),
		new TerraDrawPointMode(),
		new TerraDrawLineStringMode(),
		new TerraDrawPolygonMode()
	];
}

function point(lng: number, lat: number, id?: string): GeoJSONStoreFeatures {
	return {
		type: 'Feature',
		...(id ? { id } : {}),
		geometry: { type: 'Point', coordinates: [lng, lat] },
		properties: { mode: 'point' }
	};
}

/** A square from `[west, south]`, `size` degrees wide, drawn in polygon mode. */
function square(west: number, south: number, size: number, id?: string): GeoJSONStoreFeatures {
	const [east, north] = [west + size, south + size];
	return {
		type: 'Feature',
		...(id ? { id } : {}),
		geometry: {
			type: 'Polygon',
			coordinates: [
				[
					[west, south],
					[east, south],
					[east, north],
					[west, north],
					[west, south]
				]
			]
		},
		properties: { mode: 'polygon' }
	};
}

/** A number per Terra Draw instance, so tests compare instances without comparing them. */
const drawIds = new WeakMap<object, number>();
let lastDrawId = 0;
function idOf(draw: Draw | null): number | null {
	if (!draw) return null;
	if (!drawIds.has(draw)) drawIds.set(draw, (lastDrawId += 1));
	return drawIds.get(draw)!;
}

async function mount(props: Partial<StackProps> = {}) {
	let map: MapLibreMap | null = null;
	let draw: Draw | null = null;
	let mode: string | undefined;
	let features: GeoJSONStoreFeatures[] | undefined;
	let controls: TerraDrawControls | undefined;
	const errors = createMapErrorLog();
	const probe = createEpochProbe();

	const screen = await render(TerraDrawStack, {
		modes: createModes(),
		...props,
		onerror: errors.onerror,
		onepoch: probe.onepoch,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		},
		oncontrols: (handed: TerraDrawControls) => {
			controls = handed;
		},
		ondraw: (instance: Draw | null) => {
			draw = instance;
		},
		onmode: (value: string | undefined) => {
			mode = value;
		},
		onfeatures: (value: GeoJSONStoreFeatures[] | undefined) => {
			features = value;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);

	return {
		screen,
		map: map as unknown as MapLibreMap,
		errors,
		probe,
		controls: controls as unknown as TerraDrawControls,
		/** What `bind:draw` holds now: read it through the result, not a copy of it. */
		get draw() {
			return draw as Draw | null;
		},
		get mode() {
			return mode;
		},
		get features() {
			return features;
		}
	};
}

type Stack = Awaited<ReturnType<typeof mount>>;

/** Waits until `bind:draw` holds a started Terra Draw, and returns it. */
async function started(stack: Stack): Promise<Draw> {
	await vi.waitFor(() => expect(stack.draw?.enabled).toBe(true), WAIT);
	return stack.draw!;
}

function order(map: MapLibreMap): string[] {
	return map.getLayersOrder();
}

/** Waits until Terra Draw's `layer` draws a feature at `lngLat`. */
async function drawn(map: MapLibreMap, layer: string, lngLat: LngLatLike) {
	await vi.waitFor(() => {
		map.triggerRepaint();
		expect(map.queryRenderedFeatures(map.project(lngLat), { layers: [layer] })).not.toEqual([]);
	}, WAIT);
}

/** The ids of the features in Terra Draw's store that are drawings, sorted. */
function storedIds(draw: Draw): string[] {
	return draw
		.getSnapshot()
		.filter((feature) => !feature.properties.currentlyDrawing)
		.map((feature) => String(feature.id))
		.sort();
}

/** Swaps to `styleB`, through the `mapStyle` prop (diffed) or by hand with a rebuild. */
async function swap(stack: Stack, rebuilt: boolean) {
	if (rebuilt) {
		const before = stack.probe.epoch;
		stack.map.setStyle(styleB, { diff: false });
		await vi.waitFor(() => expect(stack.probe.epoch).toBeGreaterThan(before), WAIT);
		await settle();
	} else {
		await swapStyle(stack.screen.rerender, stack.probe, styleB);
	}
}

/** Draws a polygon with corners at `corners`, closed by a click on the first. */
function drawPolygon(map: MapLibreMap, corners: Array<[number, number]>) {
	for (const corner of corners) clickPointer(map, corner);
	clickPointer(map, corners[0]);
}

describe('<TerraDraw> on the map', () => {
	it('starts Terra Draw once the map has loaded, with its layers above the layer components before it', async () => {
		const stack = await mount();
		await started(stack);

		expect(order(stack.map)).toEqual(['base', 'lib-a', 'lib-b', ...TD]);
		for (const id of TD_SOURCES) expect(stack.map.getSource(id), id).toBeDefined();
		expect(stack.mode).toBe('static');
		expect(stack.features).toEqual([]);
		expect(stack.errors.messages()).toEqual([]);
	});

	it('takes its place among the layer components by its place in the markup', async () => {
		const before = await mount({ placement: 'before' });
		await started(before);
		expect(order(before.map)).toEqual(['base', ...TD, 'lib-a', 'lib-b']);

		// A layer component written after it goes above it, as it would above a layer.
		before.controls.set({ late: true });
		await vi.waitFor(
			() => expect(order(before.map)).toEqual(['base', ...TD, 'lib-a', 'lib-b', 'lib-c']),
			WAIT
		);
		expect(before.errors.messages()).toEqual([]);
	});

	it('puts its layers below renderBelowLayerId, follows a change, and reports a missing one once', async () => {
		const stack = await mount({ renderBelowLayerId: 'lib-a' });
		await started(stack);
		expect(order(stack.map)).toEqual(['base', ...TD, 'lib-a', 'lib-b']);

		stack.controls.set({ renderBelowLayerId: 'lib-b' });
		await settle();
		expect(order(stack.map)).toEqual(['base', 'lib-a', ...TD, 'lib-b']);

		stack.controls.set({ renderBelowLayerId: undefined });
		await settle();
		expect(order(stack.map)).toEqual(['base', 'lib-a', 'lib-b', ...TD]);

		stack.controls.set({ renderBelowLayerId: 'nowhere' });
		await settle();
		await settle();
		expect(order(stack.map)).toEqual(['base', 'lib-a', 'lib-b', ...TD]);
		expect(stack.errors.messages()).toEqual([
			'[maplibrex] Layer "td-polygon" has beforeId "nowhere", which is not in the style. It was added on top, and moves below "nowhere" if a layer component adds it later.'
		]);
	});

	it('names its layers and sources with prefixId', async () => {
		const stack = await mount({ adapterOptions: { prefixId: 'sketch' } });
		await started(stack);

		expect(order(stack.map)).toEqual([
			'base',
			'lib-a',
			'lib-b',
			...TD.map((id) => id.replace('td-', 'sketch-'))
		]);
	});
});

describe('<TerraDraw> drawing with the pointer', () => {
	it('draws a point with a click in point mode, with onchange and onfinish', async () => {
		const changes: string[] = [];
		const finished: unknown[] = [];
		const stack = await mount({
			mode: 'point',
			onchange: (_ids, type) => changes.push(type),
			onfinish: (id) => finished.push(id)
		});
		await started(stack);

		clickPointer(stack.map, [10, 10]);

		await vi.waitFor(() => expect(stack.features).toHaveLength(1), WAIT);
		const [feature] = stack.features!;
		const [lng, lat] = (feature.geometry as { coordinates: number[] }).coordinates;
		expect(lng).toBeCloseTo(10, 0);
		expect(lat).toBeCloseTo(10, 0);
		expect(feature.properties.mode).toBe('point');
		expect(finished).toEqual([feature.id]);
		expect(changes).toContain('create');
		await drawn(stack.map, 'td-point', [10, 10]);
		expect(stack.errors.messages()).toEqual([]);
	});

	it('draws a polygon with clicks, closed on its first corner', async () => {
		const finished: unknown[] = [];
		const stack = await mount({ mode: 'polygon', onfinish: (id) => finished.push(id) });
		await started(stack);

		drawPolygon(stack.map, [
			[-20, -20],
			[20, -20],
			[20, 20],
			[-20, 20]
		]);

		await vi.waitFor(() => expect(finished).toHaveLength(1), WAIT);
		expect(stack.features?.map((feature) => feature.geometry.type)).toEqual(['Polygon']);
		await drawn(stack.map, 'td-polygon', [0, 0]);
	});

	it('calls onselect and ondeselect in select mode', async () => {
		const id = crypto.randomUUID();
		const selected: unknown[] = [];
		const deselected: unknown[] = [];
		const stack = await mount({
			mode: 'select',
			features: [square(-20, -20, 40, id)],
			onselect: (selectedId) => selected.push(selectedId),
			ondeselect: (deselectedId) => deselected.push(deselectedId)
		});
		await started(stack);
		await drawn(stack.map, 'td-polygon', [0, 0]);

		clickPointer(stack.map, [0, 0]);
		await vi.waitFor(() => expect(selected).toEqual([id]), WAIT);

		clickPointer(stack.map, [40, 40]);
		await vi.waitFor(() => expect(deselected).toEqual([id]), WAIT);
	});
});

describe('<TerraDraw> mode', () => {
	it('starts in the mode given and follows a change of it', async () => {
		const stack = await mount({ mode: 'polygon' });
		const draw = await started(stack);
		expect(draw.getMode()).toBe('polygon');

		stack.controls.set({ mode: 'point' });
		await settle();
		expect(draw.getMode()).toBe('point');
		expect(stack.mode).toBe('point');
	});

	it('reports a mode it was not given through onerror, and binds the mode it stays in', async () => {
		const uncaught = captureUncaughtErrors();
		const stack = await mount({ mode: 'point' });
		const draw = await started(stack);

		stack.controls.set({ mode: 'circle' });
		await settle();

		expect(draw.getMode()).toBe('point');
		expect(stack.mode).toBe('point');
		expect(stack.errors.messages()).toEqual([
			'[maplibrex] <TerraDraw> has no mode "circle": its modes are select, point, linestring, polygon.'
		]);
		expect(uncaught.messages()).toEqual([]);
	});
});

describe('<TerraDraw> features', () => {
	it('adds the features given at mount, draws them, and binds them back with ids', async () => {
		const id = crypto.randomUUID();
		const stack = await mount({ features: [point(10, 10), square(-30, -30, 20, id)] });
		const draw = await started(stack);

		await drawn(stack.map, 'td-point', [10, 10]);
		await drawn(stack.map, 'td-polygon', [-20, -20]);
		expect(stack.features).toHaveLength(2);
		const added = stack.features!.find((feature) => feature.geometry.type === 'Point')!;
		expect(String(added.id)).toHaveLength(36);
		expect(storedIds(draw)).toEqual([String(added.id), id].sort());
	});

	it('follows a new value: adds, removes and replaces features by id', async () => {
		const [a, b, c] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
		const changes: string[] = [];
		const stack = await mount({
			features: [point(10, 10, a), point(-10, -10, b)],
			onchange: (_ids, type) => changes.push(type)
		});
		const draw = await started(stack);
		await drawn(stack.map, 'td-point', [-10, -10]);
		changes.length = 0;

		stack.controls.set({ features: [point(20, 20, a), square(-30, 10, 10, c)] });
		await settle();

		expect(storedIds(draw)).toEqual([a, c].sort());
		expect(draw.getSnapshotFeature(a)?.geometry).toEqual({ type: 'Point', coordinates: [20, 20] });
		expect(stack.features?.map((feature) => feature.id).sort()).toEqual([a, c].sort());
		await drawn(stack.map, 'td-point', [20, 20]);
		await drawn(stack.map, 'td-polygon', [-25, 15]);

		// Its own write-back is not taken for a new value: nothing changes again.
		const settled = changes.length;
		await settle();
		expect(changes).toHaveLength(settled);
		expect(stack.errors.messages()).toEqual([]);
	});

	it('reports features Terra Draw refuses through onerror and leaves them out, without throwing', async () => {
		const uncaught = captureUncaughtErrors();
		const kept = crypto.randomUUID();
		const stack = await mount({ features: [point(10, 10, kept)] });
		const draw = await started(stack);

		const noMode: GeoJSONStoreFeatures = { ...point(0, 0), properties: {} };
		const unknownMode: GeoJSONStoreFeatures = { ...point(5, 5), properties: { mode: 'circle' } };
		stack.controls.set({ features: [point(10, 10, kept), noMode, unknownMode] });
		await settle();

		expect(storedIds(draw)).toEqual([kept]);
		expect(stack.features?.map((feature) => feature.id)).toEqual([kept]);
		const messages = stack.errors.messages();
		expect(messages).toHaveLength(2);
		for (const message of messages) expect(message).toMatch(/^\[maplibrex\] Terra Draw refused/);
		expect(uncaught.messages()).toEqual([]);
	});

	it('leaves the drawing in progress out of features', async () => {
		const stack = await mount({ mode: 'polygon' });
		const draw = await started(stack);

		clickPointer(stack.map, [-20, -20]);
		clickPointer(stack.map, [20, -20]);
		movePointer(stack.map, [20, 20]);
		await settle();

		expect(draw.getSnapshot().some((feature) => feature.properties.currentlyDrawing)).toBe(true);
		expect(stack.features).toEqual([]);
	});
});

describe('<TerraDraw> through a style swap', () => {
	it.each([false, true])(
		'keeps every drawing, drawn, and the mode (rebuilt: %s)',
		async (rebuilt) => {
			const uncaught = captureUncaughtErrors();
			const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
			const stack = await mount({
				mode: 'polygon',
				features: [point(10, 10, a), square(-30, -30, 20, b)]
			});
			const draw = await started(stack);
			await drawn(stack.map, 'td-point', [10, 10]);

			await swap(stack, rebuilt);

			expect(order(stack.map)).toEqual(['base-b', 'lib-a', 'lib-b', ...TD]);
			expect(storedIds(draw)).toEqual([a, b].sort());
			expect(stack.features?.map((feature) => feature.id).sort()).toEqual([a, b].sort());
			expect(draw.getMode()).toBe('polygon');
			expect(stack.mode).toBe('polygon');
			expect(idOf(stack.draw)).toBe(idOf(draw));
			await drawn(stack.map, 'td-point', [10, 10]);
			await drawn(stack.map, 'td-polygon', [-20, -20]);

			// And it still draws.
			drawPolygon(stack.map, [
				[0, 0],
				[30, 0],
				[30, 30]
			]);
			await vi.waitFor(() => expect(stack.features).toHaveLength(3), WAIT);
			await drawn(stack.map, 'td-polygon', [22, 8]);

			expect(stack.errors.messages()).toEqual([]);
			expect(uncaught.messages()).toEqual([]);
		}
	);

	it.each([false, true])(
		'puts its layers back where they were, below renderBelowLayerId (rebuilt: %s)',
		async (rebuilt) => {
			const stack = await mount({ renderBelowLayerId: 'lib-b' });
			await started(stack);
			expect(order(stack.map)).toEqual(['base', 'lib-a', ...TD, 'lib-b']);

			await swap(stack, rebuilt);

			expect(order(stack.map)).toEqual(['base-b', 'lib-a', ...TD, 'lib-b']);
			expect(stack.errors.messages()).toEqual([]);
		}
	);

	it.each([false, true])('carries on with a drawing in progress (rebuilt: %s)', async (rebuilt) => {
		const uncaught = captureUncaughtErrors();
		const finished: unknown[] = [];
		const stack = await mount({ mode: 'polygon', onfinish: (id) => finished.push(id) });
		await started(stack);

		clickPointer(stack.map, [-20, -20]);
		clickPointer(stack.map, [20, -20]);
		movePointer(stack.map, [20, 20]);
		await settle();

		await swap(stack, rebuilt);

		clickPointer(stack.map, [20, 20]);
		clickPointer(stack.map, [-20, -20]);
		await vi.waitFor(() => expect(finished).toHaveLength(1), WAIT);
		expect(stack.features?.map((feature) => feature.geometry.type)).toEqual(['Polygon']);
		await drawn(stack.map, 'td-polygon', [5, -10]);
		expect(stack.errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	it.each([false, true])(
		'draws a change made in the same frame as the swap, without an error (rebuilt: %s)',
		async (rebuilt) => {
			const uncaught = captureUncaughtErrors();
			const stack = await mount();
			const draw = await started(stack);
			await settle();
			const before = stack.probe.epoch;

			// Terra Draw draws a change in the next animation frame, which comes
			// after the swap has taken its sources out of the style.
			draw.addFeatures([point(10, 10)]);
			if (rebuilt) stack.map.setStyle(styleB, { diff: false });
			else await stack.screen.rerender({ mapStyle: styleB });
			await vi.waitFor(() => expect(stack.probe.epoch).toBeGreaterThan(before), WAIT);
			await settle();

			await drawn(stack.map, 'td-point', [10, 10]);
			expect(stack.errors.messages()).toEqual([]);
			expect(uncaught.messages()).toEqual([]);
		}
	);
});

describe('<TerraDraw> unmount and mount again', () => {
	it('stops Terra Draw: its layers, sources and canvas listeners go, double-click zoom comes back, and the binding is null', async () => {
		const changes: string[] = [];
		const stack = await mount({ mode: 'point', onchange: (_ids, type) => changes.push(type) });
		const draw = await started(stack);
		// Terra Draw's drawing modes turn the map's double-click zoom off.
		expect(stack.map.doubleClickZoom.isEnabled()).toBe(false);

		stack.controls.set({ show: false });
		await settle();

		expect(order(stack.map)).toEqual(['base', 'lib-a', 'lib-b']);
		expect(stack.map.doubleClickZoom.isEnabled()).toBe(true);
		for (const id of TD_SOURCES) expect(stack.map.getSource(id), id).toBeUndefined();
		expect(draw.enabled).toBe(false);
		expect(stack.draw).toBeNull();

		clickPointer(stack.map, [10, 10]);
		await settle();
		expect(changes).toEqual([]);
		expect(draw.getSnapshot()).toEqual([]);
		expect(stack.errors.messages()).toEqual([]);
	});

	it('mounts again with new modes and the features it is given', async () => {
		const id = crypto.randomUUID();
		const stack = await mount({ mode: 'point', features: [point(10, 10, id)] });
		const first = await started(stack);

		stack.controls.set({ show: false });
		await settle();
		stack.controls.set({ modes: createModes(), show: true });
		const second = await started(stack);

		expect(idOf(second)).not.toBe(idOf(first));
		expect(storedIds(second)).toEqual([id]);
		expect(second.getMode()).toBe('point');
		expect(order(stack.map)).toEqual(['base', 'lib-a', 'lib-b', ...TD]);
		await drawn(stack.map, 'td-point', [10, 10]);
		expect(stack.errors.messages()).toEqual([]);
	});

	it('reports modes an earlier Terra Draw took, instead of throwing', async () => {
		const uncaught = captureUncaughtErrors();
		const stack = await mount();
		await started(stack);

		stack.controls.set({ show: false });
		await settle();
		stack.controls.set({ show: true });
		await settle();
		await settle();

		expect(stack.draw).toBeNull();
		expect(stack.errors.messages()).toEqual([
			'[maplibrex] <TerraDraw> was given the mode "select", which an earlier Terra Draw took. Terra Draw takes a mode once: create the modes anew for each <TerraDraw> that mounts.'
		]);
		expect(uncaught.messages()).toEqual([]);
	});

	it('unmounts while a replacement style loads, without an error', async () => {
		const uncaught = captureUncaughtErrors();
		const stack = await mount({ mode: 'point', features: [point(10, 10)] });
		const draw = await started(stack);
		const style = deferredStyleUrl();

		stack.map.setStyle(style.url, { diff: false });
		await settle();
		stack.controls.set({ show: false });
		await settle();
		expect(draw.enabled).toBe(false);

		const before = stack.probe.epoch;
		style.resolve(styleB);
		await vi.waitFor(() => expect(stack.probe.epoch).toBeGreaterThan(before), WAIT);
		await settle();

		expect(order(stack.map)).toEqual(['base-b', 'lib-a', 'lib-b']);
		for (const id of TD_SOURCES) expect(stack.map.getSource(id), id).toBeUndefined();
		expect(stack.errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	it('makes a new Terra Draw for new modes, carrying the drawings and the mode over', async () => {
		const id = crypto.randomUUID();
		const stack = await mount({ mode: 'point', features: [point(10, 10, id)] });
		const first = await started(stack);

		stack.controls.set({ modes: createModes() });
		await vi.waitFor(() => expect(idOf(stack.draw)).not.toBe(idOf(first)), WAIT);
		const second = await started(stack);

		expect(first.enabled).toBe(false);
		expect(storedIds(second)).toEqual([id]);
		expect(second.getMode()).toBe('point');
		expect(order(stack.map)).toEqual(['base', 'lib-a', 'lib-b', ...TD]);
		await drawn(stack.map, 'td-point', [10, 10]);
		expect(stack.errors.messages()).toEqual([]);
	});
});
