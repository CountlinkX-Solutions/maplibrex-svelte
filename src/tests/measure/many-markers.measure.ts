import { expect, inject, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import ManyMarkersBench, { type Variant } from './ManyMarkersBench.svelte';

/**
 * The measurement behind the "Many markers" guide. Not part of `npm run
 * test`: run it alone with `npm run measure:markers`, which writes a table
 * to `many-markers.results.md` next to this file, ignored by git. For each
 * number of points and each way of drawing them, on an 800 x 600 map with a
 * blank style and every point in view:
 *
 * - mount: from rendering the map until it is idle with its markers in the
 *   DOM and their number steady for ten frames;
 * - camera: twenty `jumpTo` pans and zooms over the points, each waited for
 *   until the map is idle and two more frames have run, which is when
 *   `<FeatureMarkers>` has followed; a proxy for how heavy moving the map
 *   is, not a frame rate;
 * - long frames: the frames of the camera sequence that came over 50 ms
 *   after the one before, as `requestAnimationFrame` sees them, and the
 *   longest. A visitor sees each as a stutter. (Chromium's long task and
 *   long animation frame reports stayed empty in the test frame here, so the
 *   frames are timed directly.)
 *
 * Headless Chromium draws WebGL in software, in its GPU process: every frame
 * takes long there whatever is drawn, which the camera column carries and a
 * machine with a GPU would not, while marker work runs on the page's main
 * thread, which the long frames show. The numbers compare the ways with
 * one another on one machine, not how fast any of them is for a visitor.
 * Each cell is the median of three runs.
 *
 * `MEASURE_COUNTS` and `MEASURE_WAYS` in the environment, lists separated by
 * commas, measure only those numbers of points and those ways, such as
 * `MEASURE_COUNTS=2000,10000 MEASURE_WAYS=markers,feature-markers`.
 */

declare module 'vitest' {
	export interface ProvidedContext {
		/** `MEASURE_COUNTS`, read by `vitest.measure.config.ts`. */
		measureCounts: string;
		/** `MEASURE_WAYS`, read by `vitest.measure.config.ts`. */
		measureWays: string;
	}
}

const ALL_COUNTS = [100, 500, 2_000, 10_000];
const ALL_VARIANTS: Variant[] = [
	'markers',
	'feature-markers',
	'feature-markers-all',
	'feature-markers-clustered',
	'circle-layer'
];

/** The items of `all` that the comma-separated `selection` names, or all of them when it is empty. */
function selected<T>(all: T[], selection: string): T[] {
	const names = selection
		.split(',')
		.map((name) => name.trim())
		.filter(Boolean);
	if (names.length === 0) return all;

	const unknown = names.filter((name) => !all.some((item) => String(item) === name));
	if (unknown.length > 0) {
		throw new Error(`Unknown: ${unknown.join(', ')}. Choose from: ${all.join(', ')}.`);
	}
	return all.filter((item) => names.includes(String(item)));
}

const COUNTS = selected(ALL_COUNTS, inject('measureCounts'));
const VARIANTS = selected(ALL_VARIANTS, inject('measureWays'));
const RUNS = 3;
const LONG = { timeout: 300_000, interval: 5 };

/** Points spread over the view of the map at zoom 3, with ids, the same on every run. */
function points(count: number): FeatureCollection<Point> {
	let seed = 7;
	const random = () => {
		seed = (seed * 1103515245 + 12345) % 2147483648;
		return seed / 2147483648;
	};
	return {
		type: 'FeatureCollection',
		features: Array.from({ length: count }, (_, index) => ({
			type: 'Feature',
			id: index + 1,
			properties: {},
			geometry: { type: 'Point', coordinates: [-30 + random() * 60, -20 + random() * 40] }
		}))
	};
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** The map is idle, and two frames have run since, in which `<FeatureMarkers>` follows. */
async function settled(map: MapLibreMap): Promise<void> {
	if (!map.loaded() || map.isMoving()) await map.once('idle');
	await frame();
	await frame();
}

/** Twenty pans and zooms, the same for every way: a figure-of-eight over the points. */
const CAMERA = Array.from({ length: 20 }, (_, step) => ({
	center: [Math.sin(step / 2) * 15, Math.sin(step) * 8] as [number, number],
	zoom: 3 + (step % 4) * 0.5
}));

type Row = {
	variant: Variant;
	count: number;
	markers: number;
	mount: number;
	camera: number;
	longFrames: number;
	longest: number;
};

const median = (values: number[]) =>
	[...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function measure(variant: Variant, count: number): Promise<Row> {
	const data = points(count);
	let map: MapLibreMap | null = null;

	const start = performance.now();
	const screen = await render(ManyMarkersBench, {
		variant,
		data,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), LONG);
	const ready = map as unknown as MapLibreMap;
	const container = ready.getContainer();
	const markers = () => container.querySelectorAll('.maplibregl-marker').length;

	if (variant === 'circle-layer') {
		await vi.waitFor(() => expect(ready.isSourceLoaded('points')).toBe(true), LONG);
	} else {
		await vi.waitFor(() => expect(markers()).toBeGreaterThan(0), LONG);
	}
	// Steady: the same number of markers for ten frames in a row.
	let steady = 0;
	let last = markers();
	while (steady < 10) {
		await settled(ready);
		const now = markers();
		steady = now === last ? steady + 1 : 0;
		last = now;
	}
	const mount = performance.now() - start;
	const shown = markers();

	// Every frame of the sequence, as requestAnimationFrame sees them: a
	// frame comes late when the main thread is busy.
	const frames: number[] = [];
	let watching = true;
	let previous = performance.now();
	const watch = (time: number) => {
		frames.push(time - previous);
		previous = time;
		if (watching) requestAnimationFrame(watch);
	};
	requestAnimationFrame(watch);
	const cameraStart = performance.now();
	for (const step of CAMERA) {
		ready.jumpTo(step);
		await settled(ready);
	}
	const camera = performance.now() - cameraStart;
	watching = false;
	await frame();
	const longFrames = frames.filter((duration) => duration > 50).length;
	const longest = Math.max(...frames);

	await screen.unmount();
	return { variant, count, markers: shown, mount, camera, longFrames, longest };
}

/** The table so far, written after every cell, so a run cut short keeps what it measured. */
async function write(rows: Row[]): Promise<void> {
	await commands.writeFile(
		'src/tests/measure/many-markers.results.md',
		[
			`${navigator.userAgent}; ${navigator.hardwareConcurrency} logical processors; median of ${RUNS} runs`,
			'',
			'| points | way | markers in the DOM | mount (ms) | 20 camera moves (ms) | long frames | longest frame (ms) |',
			'| ---: | --- | ---: | ---: | ---: | ---: | ---: |',
			...rows.map(
				(row) =>
					`| ${row.count} | ${row.variant} | ${row.markers} | ${Math.round(row.mount)} | ${Math.round(row.camera)} | ${row.longFrames} | ${Math.round(row.longest)} |`
			)
		].join('\n') + '\n'
	);
}

it('measures mount and camera time of many points, each way', { timeout: 10_800_000 }, async () => {
	const rows: Row[] = [];
	for (const count of COUNTS) {
		for (const variant of VARIANTS) {
			const runs: Row[] = [];
			for (let run = 0; run < RUNS; run += 1) runs.push(await measure(variant, count));
			rows.push({
				variant,
				count,
				markers: median(runs.map((row) => row.markers)),
				mount: median(runs.map((row) => row.mount)),
				camera: median(runs.map((row) => row.camera)),
				longFrames: median(runs.map((row) => row.longFrames)),
				longest: median(runs.map((row) => row.longest))
			});
			await write(rows);
		}
	}
	expect(rows).toHaveLength(COUNTS.length * VARIANTS.length);
});
