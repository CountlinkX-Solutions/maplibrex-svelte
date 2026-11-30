import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { LngLatBoundsLike, Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import FitStack, { type FitControls } from './fixtures/FitStack.svelte';
import type { Camera } from './fixtures/CameraStack.svelte';
import { WAIT, settle } from './fixtures/lifecycle.js';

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

	return {
		map: map as unknown as MapLibreMap,
		camera: controls as unknown as FitControls,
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
		const { map, camera } = await mountFit({ bounds: BOUNDS, cameraMode: 'jump' });
		await loaded(map);
		const zoom = map.getZoom();

		camera.set({ bearing: 20 });
		await atRest(map);

		expect(map.getBearing()).toBeCloseTo(20, 5);
		expect(map.getZoom()).toBeCloseTo(zoom, 5);
	});
});
