import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { cdp } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { getVersion, type LngLatBoundsLike, type Map as MapLibreMap } from 'maplibre-gl';
import { tick, type ComponentProps } from 'svelte';
import FitStack, { type FitControls } from './fixtures/FitStack.svelte';
import type { Camera } from './fixtures/CameraStack.svelte';
import { WAIT, deferredStyleUrl, settle } from './fixtures/lifecycle.js';
import { maplibreAtLeast } from '#lib/internal/fit.js';
import type { LngLatBoundsTuple } from '#lib/types.js';

/**
 * Issue #5: fitting the camera to bounds, at creation and to data that
 * arrives later, without the raw map, and without the two-way camera binding
 * of #18 undoing the fit.
 *
 * The expected camera is what the map itself computes for the bounds, read
 * once the map is at rest at the size it is shown at. Camera values are
 * compared within 1e-5: the write-back skips differences below
 * CAMERA_EPSILON (1e-6), so a bound value may trail the map by float noise.
 */

const START: Camera = { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 };

const BOUNDS: [[number, number], [number, number]] = [
	[10, 10],
	[20, 20]
];

type FitProps = Partial<ComponentProps<typeof FitStack>>;

async function mountFit(props: FitProps = {}) {
	let map: MapLibreMap | null = null;
	let controls: FitControls | null = null;

	const screen = await render(FitStack, {
		initial: START,
		...props,
		oncontrols: (value: FitControls) => {
			controls = value;
		},
		onmap: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);

	const camera = controls as unknown as FitControls;
	return {
		map: map as unknown as MapLibreMap,
		camera,
		/** Assigns camera props as an app would, and lets Svelte run its effects. */
		set: async (next: Camera) => {
			camera.set(next);
			await tick();
		},
		rerender: (next: FitProps) => screen.rerender(next)
	};
}

async function loaded(map: MapLibreMap): Promise<void> {
	if (!map.loaded()) await new Promise<void>((resolve) => map.once('load', () => resolve()));
	await atRest(map);
}

async function atRest(map: MapLibreMap): Promise<void> {
	await vi.waitFor(() => expect(map.isMoving()).toBe(false), WAIT);
	await settle();
}

/** The camera the map computes for `bounds` at its current size and padding. */
function fitted(map: MapLibreMap, bounds: LngLatBoundsLike = BOUNDS) {
	const camera = map.cameraForBounds(bounds);
	if (!camera) throw new Error('The map cannot fit the bounds.');
	const center = camera.center as { lng: number; lat: number };
	return { lng: center.lng, lat: center.lat, zoom: camera.zoom as number };
}

function expectCameraAt(map: MapLibreMap, expected: { lng: number; lat: number; zoom: number }) {
	expect(map.getCenter().lng).toBeCloseTo(expected.lng, 5);
	expect(map.getCenter().lat).toBeCloseTo(expected.lat, 5);
	expect(map.getZoom()).toBeCloseTo(expected.zoom, 5);
}

/** The bound camera props hold where the map is. */
function expectBoundAtMap(map: MapLibreMap, camera: FitControls) {
	const [lng, lat] = camera.values.center as [number, number];
	expect(lng).toBeCloseTo(map.getCenter().lng, 5);
	expect(lat).toBeCloseTo(map.getCenter().lat, 5);
	expect(camera.values.zoom).toBeCloseTo(map.getZoom(), 5);
	expect(camera.values.bearing).toBeCloseTo(map.getBearing(), 5);
}

describe('bounds at creation (#5)', () => {
	it.each([{ twoWay: true }, { twoWay: false }])(
		'is not undone by center and zoom (two-way: $twoWay)',
		async ({ twoWay }) => {
			const { map } = await mountFit({ twoWay, bounds: BOUNDS });
			await loaded(map);

			expectCameraAt(map, fitted(map));
		}
	);

	it('is not undone by center and zoom when given through options', async () => {
		const { map } = await mountFit({ options: { bounds: BOUNDS } });
		await loaded(map);

		expectCameraAt(map, fitted(map));
	});

	it('writes the fitted camera back to the bound props', async () => {
		const { map, camera } = await mountFit({ bounds: BOUNDS });
		await loaded(map);

		expectCameraAt(map, fitted(map));
		expectBoundAtMap(map, camera);
	});

	it('stands in for center and zoom only, keeping bearing and pitch', async () => {
		const { map, camera } = await mountFit({
			initial: { ...START, bearing: 30, pitch: 20 },
			bounds: BOUNDS
		});
		await loaded(map);

		expect(map.getBearing()).toBeCloseTo(30, 5);
		expect(map.getPitch()).toBeCloseTo(20, 5);
		const camera30 = map.cameraForBounds(BOUNDS, { bearing: 30 });
		expect(map.getZoom()).toBeCloseTo(camera30?.zoom as number, 5);
		expectBoundAtMap(map, camera);
	});

	it('still moves the map when a camera prop is assigned afterwards', async () => {
		const { map, set } = await mountFit({ bounds: BOUNDS, cameraMode: 'jump' });
		await loaded(map);
		const zoom = map.getZoom();

		await set({ bearing: 20 });
		await atRest(map);

		expect(map.getBearing()).toBeCloseTo(20, 5);
		expect(map.getZoom()).toBeCloseTo(zoom, 5);
	});
});

/** The bounds as a `[west, south, east, north]` box on the screen. */
function screenBox(map: MapLibreMap, [[west, south], [east, north]] = BOUNDS) {
	const northWest = map.project([west, north]);
	const southEast = map.project([east, south]);
	return { left: northWest.x, top: northWest.y, right: southEast.x, bottom: southEast.y };
}

type Inset = { top: number; bottom: number; left: number; right: number };

/**
 * The bounds fill the viewport less `inset` along one axis and sit centred
 * in it along both, as a fit leaves them. Within half a pixel.
 */
function expectFramed(map: MapLibreMap, inset: Inset) {
	const box = screenBox(map);
	const container = map.getContainer();
	const room = {
		left: box.left - inset.left,
		right: container.clientWidth - inset.right - box.right,
		top: box.top - inset.top,
		bottom: container.clientHeight - inset.bottom - box.bottom
	};

	expect(room.left).toBeCloseTo(room.right, 0);
	expect(room.top).toBeCloseTo(room.bottom, 0);
	expect(Math.min(room.left, room.top)).toBeCloseTo(0, 0);
}

const ELSEWHERE = { center: [-40, -30] as [number, number], zoom: 1 };

describe('<FitBounds> (#5)', () => {
	it('fits the map to its bounds once mounted, and writes the camera back', async () => {
		const { map, camera, rerender } = await mountFit();
		await loaded(map);

		await rerender({ fit: { bounds: BOUNDS } });
		await atRest(map);

		expectCameraAt(map, fitted(map));
		expectBoundAtMap(map, camera);
	});

	it('fits again when the bounds change by value', async () => {
		const { map, rerender } = await mountFit({ fit: { bounds: BOUNDS } });
		await loaded(map);

		const next: [[number, number], [number, number]] = [
			[-20, -10],
			[-5, 5]
		];
		await rerender({ fit: { bounds: next } });
		await atRest(map);

		expectCameraAt(map, fitted(map, next));
	});

	it('does not fit again for equal bounds, in any shape', async () => {
		const { map, rerender } = await mountFit({ fit: { bounds: BOUNDS } });
		await loaded(map);
		map.jumpTo(ELSEWHERE);
		await atRest(map);

		await rerender({
			fit: {
				bounds: [
					[10, 10],
					[20, 20]
				]
			}
		});
		await atRest(map);
		await rerender({ fit: { bounds: [10, 10, 20, 20] } });
		await atRest(map);

		expect(map.getCenter().lng).toBeCloseTo(-40, 5);
		expect(map.getZoom()).toBeCloseTo(1, 5);
	});

	it('fits again to the same bounds when refit changes', async () => {
		const { map, rerender } = await mountFit({ fit: { bounds: BOUNDS, refit: 0 } });
		await loaded(map);
		map.jumpTo(ELSEWHERE);
		await atRest(map);

		await rerender({ fit: { bounds: BOUNDS, refit: 1 } });
		await atRest(map);

		expectCameraAt(map, fitted(map));
	});

	it('leaves the camera where it is when bounds becomes undefined, and fits a later value', async () => {
		const { map, rerender } = await mountFit({ fit: { bounds: BOUNDS } });
		await loaded(map);
		map.jumpTo(ELSEWHERE);
		await atRest(map);

		await rerender({ fit: { bounds: undefined } });
		await atRest(map);
		expect(map.getCenter().lng).toBeCloseTo(-40, 5);
		expect(map.getZoom()).toBeCloseTo(1, 5);

		await rerender({ fit: { bounds: BOUNDS } });
		await atRest(map);
		expectCameraAt(map, fitted(map));
	});

	it('passes the fit options on to MapLibre', async () => {
		const { map, rerender } = await mountFit();
		await loaded(map);

		await rerender({ fit: { bounds: BOUNDS, padding: 40 } });
		await atRest(map);
		const padded = map.cameraForBounds(BOUNDS, { padding: 40 });
		expect(map.getZoom()).toBeCloseTo(padded?.zoom as number, 5);

		const tiny: [[number, number], [number, number]] = [
			[10, 10],
			[10.001, 10.001]
		];
		await rerender({ fit: { bounds: tiny, maxZoom: 6, duration: 0 } });
		// No animation: the map is there as soon as the fit is made.
		expect(map.isMoving()).toBe(false);
		expect(map.getZoom()).toBeCloseTo(6, 5);
	});

	it('jumps to the bounds before the map has loaded, and keeps them over the style camera', async () => {
		const style = deferredStyleUrl();
		const { map } = await mountFit({ initial: {}, mapStyle: style.url, fit: { bounds: BOUNDS } });
		await settle();

		expect(map.loaded()).toBe(false);
		expect(map.isMoving()).toBe(false);
		expectCameraAt(map, fitted(map));

		style.resolve({ version: 8, center: [-50, -20], zoom: 1, sources: {}, layers: [] });
		await loaded(map);
		expectCameraAt(map, fitted(map));
	});

	it('waits for a container with no size, and fits once it has one', async () => {
		const { map, rerender } = await mountFit({ hidden: true, fit: { bounds: BOUNDS } });
		await loaded(map);
		expect(map.getCenter().lng).toBeCloseTo(0, 5);
		expect(map.getZoom()).toBeCloseTo(2, 5);

		await rerender({ hidden: false });
		await vi.waitFor(() => expectCameraAt(map, fitted(map)), WAIT);
		await atRest(map);

		expectCameraAt(map, fitted(map));
		expect(map.getCanvas().clientWidth).toBe(320);
	});

	it('fits for the size of a container shown in the same update', async () => {
		const { map, rerender } = await mountFit({ hidden: true });
		await loaded(map);

		await rerender({ hidden: false, fit: { bounds: BOUNDS } });
		await atRest(map);
		await vi.waitFor(() => expect(map.getCanvas().clientWidth).toBe(320), WAIT);
		await atRest(map);

		expectCameraAt(map, fitted(map));
	});

	it('stops waiting for a size once unmounted', async () => {
		const { map, rerender } = await mountFit({ hidden: true, fit: { bounds: BOUNDS } });
		await loaded(map);

		await rerender({ fit: undefined });
		await rerender({ hidden: false });
		await vi.waitFor(() => expect(map.getCanvas().clientWidth).toBe(320), WAIT);
		await atRest(map);

		expect(map.getCenter().lng).toBeCloseTo(0, 5);
		expect(map.getZoom()).toBeCloseTo(2, 5);
	});

	it.each([{ twoWay: true }, { twoWay: false }])(
		'ends at the fit when it starts during a camera prop animation (two-way: $twoWay)',
		async ({ twoWay }) => {
			const { map, camera, set, rerender } = await mountFit({ twoWay });
			await loaded(map);

			const moving = new Promise<void>((resolve) => map.once('move', () => resolve()));
			await set({ zoom: 6 });
			await moving;
			expect(map.isMoving()).toBe(true);
			await rerender({ fit: { bounds: BOUNDS } });
			await atRest(map);

			expectCameraAt(map, fitted(map));
			if (twoWay) expectBoundAtMap(map, camera);
		}
	);

	it('lets camera props move the map after a fit', async () => {
		const { map, camera, set } = await mountFit({
			cameraMode: 'jump',
			fit: { bounds: BOUNDS }
		});
		await loaded(map);
		const zoom = map.getZoom();

		await set({ bearing: 20 });
		await atRest(map);

		expect(map.getBearing()).toBeCloseTo(20, 5);
		expect(map.getZoom()).toBeCloseTo(zoom, 5);
		expectBoundAtMap(map, camera);
	});

	const MAP_PADDING = { top: 0, bottom: 0, left: 120, right: 0 };

	it('adds the fit padding to the map padding, as MapLibre does', async () => {
		const { map, rerender } = await mountFit({ padding: MAP_PADDING });
		await loaded(map);

		await rerender({ fit: { bounds: BOUNDS, padding: 20 } });
		await atRest(map);

		expectFramed(map, { top: 20, bottom: 20, left: 140, right: 20 });
	});

	it('frames the bounds within the fit padding alone with absolutePadding', async () => {
		const { map, rerender } = await mountFit({ padding: MAP_PADDING });
		await loaded(map);

		await rerender({ fit: { bounds: BOUNDS, padding: 20, absolutePadding: true } });
		await atRest(map);

		expectFramed(map, { top: 20, bottom: 20, left: 20, right: 20 });
		// From 6.12 the map takes the fit padding; before, it keeps its own.
		const padding = maplibreAtLeast(getVersion(), 6, 12)
			? { top: 20, bottom: 20, left: 20, right: 20 }
			: MAP_PADDING;
		expect(map.getPadding()).toEqual(padding);
	});

	it('is instant under prefers-reduced-motion, unless essential', async () => {
		await cdp().send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		onTestFinished(async () => {
			await cdp().send('Emulation.setEmulatedMedia', { features: [] });
		});
		expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);

		const { map, rerender } = await mountFit();
		await loaded(map);

		await rerender({ fit: { bounds: BOUNDS } });
		await settle();
		expect(map.isMoving()).toBe(false);
		expectCameraAt(map, fitted(map));

		const moving = new Promise<void>((resolve) => map.once('move', () => resolve()));
		await rerender({ fit: { bounds: [-20, -10, -5, 5], essential: true } });
		await moving;
		expect(map.isMoving()).toBe(true);
		await atRest(map);
	});
});

/** Every value `visibleBounds` took, once per update, starting with `null`. */
function recordVisibleBounds() {
	const history: (LngLatBoundsTuple | null)[] = [];
	return {
		onvisiblebounds: (value: LngLatBoundsTuple | null) => history.push(value),
		history,
		get current() {
			return history.at(-1) ?? null;
		}
	};
}

function expectBoundsOfMap(map: MapLibreMap, actual: LngLatBoundsTuple | null) {
	expect(actual).not.toBeNull();
	const [[west, south], [east, north]] = map.getBounds().toArray();
	const [[actualWest, actualSouth], [actualEast, actualNorth]] = actual as LngLatBoundsTuple;
	expect(actualWest).toBeCloseTo(west, 5);
	expect(actualSouth).toBeCloseTo(south, 5);
	expect(actualEast).toBeCloseTo(east, 5);
	expect(actualNorth).toBeCloseTo(north, 5);
}

describe('visibleBounds (#35)', () => {
	it('holds the bounds the map shows once it has loaded, and null before', async () => {
		const style = deferredStyleUrl();
		const visible = recordVisibleBounds();
		const { map } = await mountFit({ mapStyle: style.url, ...visible });
		// Moves before the first load are setup, not a view anyone has seen.
		map.jumpTo({ center: [5, 5] });
		await settle();
		expect(visible.current).toBeNull();

		style.resolve({ version: 8, sources: {}, layers: [] });
		await loaded(map);

		expectBoundsOfMap(map, visible.current);
	});

	it('is written once a move ends, not on every frame of it', async () => {
		const visible = recordVisibleBounds();
		const { map, set } = await mountFit(visible);
		await loaded(map);
		const before = visible.history.length;
		const frames: number[] = [];
		map.on('move', () => frames.push(visible.history.length));

		await set({ zoom: 5 });
		await atRest(map);

		expect(frames.length).toBeGreaterThan(1);
		expect(new Set(frames)).toEqual(new Set([before]));
		expect(visible.history.length).toBe(before + 1);
		expectBoundsOfMap(map, visible.current);
	});

	it('is not written when a move ends where it began', async () => {
		const visible = recordVisibleBounds();
		const { map } = await mountFit(visible);
		await loaded(map);
		const before = visible.history.length;
		const current = visible.current;

		// Fires `moveend` with the map at the same size and camera.
		map.resize();
		await settle();
		map.jumpTo({ center: map.getCenter(), zoom: map.getZoom() });
		await settle();

		expect(visible.history.length).toBe(before);
		expect(visible.current).toEqual(current);
	});

	it('follows the container when it changes size', async () => {
		const visible = recordVisibleBounds();
		const { map, rerender } = await mountFit(visible);
		await loaded(map);
		const [[west], [east]] = visible.current as LngLatBoundsTuple;

		await rerender({ width: 480 });
		await vi.waitFor(() => expect(map.getCanvas().clientWidth).toBe(480), WAIT);
		await atRest(map);

		expectBoundsOfMap(map, visible.current);
		const [[wider], [further]] = visible.current as LngLatBoundsTuple;
		expect(further - wider).toBeGreaterThan(east - west);
	});

	it('holds the fitted view after a <FitBounds> fit', async () => {
		const visible = recordVisibleBounds();
		const { map, rerender } = await mountFit(visible);
		await loaded(map);

		await rerender({ fit: { bounds: BOUNDS } });
		await atRest(map);

		expectBoundsOfMap(map, visible.current);
	});
});
