import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import MapPropsStack, { type BoundCamera } from './fixtures/MapPropsStack.svelte';
import { WAIT, captureUncaughtErrors, createMapErrorLog, settle } from './fixtures/lifecycle.js';

/**
 * Issue #32: the camera limits MapLibre can change at runtime are props of
 * `<MapLibre>` that follow changes, call MapLibre's setter only on a change by
 * value, and leave the bound camera props where a limit put the camera.
 */

type StackProps = ComponentProps<typeof MapPropsStack>;
type Constraints = NonNullable<StackProps['constraints']>;

const START: BoundCamera = { center: [0, 0], zoom: 2, bearing: 0, pitch: 0 };

async function mount(props: Partial<StackProps> = {}) {
	let map: MapLibreMap | null = null;
	let camera: BoundCamera = {};
	const errors = createMapErrorLog();
	const uncaught = captureUncaughtErrors();

	let current: StackProps = {
		initial: START,
		...props,
		onerror: errors.onerror,
		onmapready: (instance) => (map = instance),
		oncamera: (next) => (camera = next)
	};
	const screen = await render(MapPropsStack, current);
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	await settle();

	const rerender = async (next: Partial<StackProps>) => {
		current = { ...current, ...next };
		await screen.rerender(current);
		await settle();
	};

	return {
		map: map as unknown as MapLibreMap,
		rerender,
		errors,
		uncaught,
		get camera() {
			return camera;
		}
	};
}

function readLimits(map: MapLibreMap) {
	return {
		minZoom: map.getMinZoom(),
		maxZoom: map.getMaxZoom(),
		minPitch: map.getMinPitch(),
		maxPitch: map.getMaxPitch(),
		maxBounds: map.getMaxBounds()?.toArray() ?? null,
		renderWorldCopies: map.getRenderWorldCopies()
	};
}

const LIMITS: Constraints = {
	minZoom: 1,
	maxZoom: 9,
	minPitch: 5,
	maxPitch: 40,
	maxBounds: [
		[-60, -50],
		[60, 50]
	],
	renderWorldCopies: false
};

describe('camera limits as props (#32)', () => {
	it('gives the map the limits it is created with', async () => {
		const { map, uncaught } = await mount({ constraints: LIMITS });

		expect(readLimits(map)).toEqual({
			minZoom: 1,
			maxZoom: 9,
			minPitch: 5,
			maxPitch: 40,
			maxBounds: [
				[-60, -50],
				[60, 50]
			],
			renderWorldCopies: false
		});
		expect(uncaught.messages()).toEqual([]);
	});

	it('changes each limit when its prop changes', async () => {
		const { map, rerender, errors, uncaught } = await mount({ constraints: LIMITS });

		await rerender({
			constraints: {
				minZoom: 0.5,
				maxZoom: 12,
				minPitch: 0,
				maxPitch: 55,
				maxBounds: [-90, -60, 90, 60],
				renderWorldCopies: true
			}
		});

		expect(readLimits(map)).toEqual({
			minZoom: 0.5,
			maxZoom: 12,
			minPitch: 0,
			maxPitch: 55,
			maxBounds: [
				[-90, -60],
				[90, 60]
			],
			renderWorldCopies: true
		});
		expect(errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	it('calls no setter for a limit passed again with the same value', async () => {
		const { map, rerender } = await mount({ constraints: LIMITS });
		const setters = [
			'setMinZoom',
			'setMaxZoom',
			'setMinPitch',
			'setMaxPitch',
			'setMaxBounds',
			'setRenderWorldCopies'
		] as const;
		const spies = setters.map((name) => vi.spyOn(map, name));

		// New objects with the same values, as a spread props object gives.
		await rerender({
			constraints: { ...LIMITS, maxBounds: [-60, -50, 60, 50] },
			cameraMode: 'ease'
		});

		expect(spies.map((spy) => spy.mock.calls.length)).toEqual([0, 0, 0, 0, 0, 0]);
	});

	it('goes back to what options gave the map, or to MapLibre default, when a prop is unset', async () => {
		const { map, rerender, uncaught } = await mount({
			options: { minZoom: 1.5, maxBounds: [-30, -30, 30, 30] },
			constraints: LIMITS
		});

		await rerender({ constraints: {} });

		expect(readLimits(map)).toEqual({
			minZoom: 1.5,
			maxZoom: 22,
			minPitch: 0,
			maxPitch: 60,
			maxBounds: [
				[-30, -30],
				[30, 30]
			],
			renderWorldCopies: true
		});
		expect(uncaught.messages()).toEqual([]);
	});

	it('leaves a limit alone that no prop ever set', async () => {
		const { map, rerender } = await mount({ options: { maxZoom: 8 } });
		map.setMinPitch(10);

		await rerender({ constraints: { minZoom: 1 } });

		expect(map.getMaxZoom()).toBe(8);
		expect(map.getMinPitch()).toBe(10);
		expect(map.getMinZoom()).toBe(1);
	});

	it('moves both ends of a range at once, in the order MapLibre accepts', async () => {
		const { map, rerender, errors, uncaught } = await mount({
			constraints: { minZoom: 1, maxZoom: 4, minPitch: 0, maxPitch: 10 }
		});

		await rerender({ constraints: { minZoom: 6, maxZoom: 10, minPitch: 20, maxPitch: 50 } });
		expect(readLimits(map)).toMatchObject({ minZoom: 6, maxZoom: 10, minPitch: 20, maxPitch: 50 });

		await rerender({ constraints: { minZoom: 0, maxZoom: 2, minPitch: 0, maxPitch: 5 } });
		expect(readLimits(map)).toMatchObject({ minZoom: 0, maxZoom: 2, minPitch: 0, maxPitch: 5 });

		expect(errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	it('reports a range MapLibre refuses through onerror instead of throwing', async () => {
		const { map, rerender, errors, uncaught } = await mount({ constraints: { maxZoom: 10 } });

		await rerender({ constraints: { minZoom: 12, maxZoom: 10 } });

		expect(errors.messages()).toEqual([expect.stringContaining('minZoom')]);
		expect(map.getMaxZoom()).toBe(10);
		expect(uncaught.messages()).toEqual([]);
	});

	it('leaves the bound camera where a new limit put the map', async () => {
		const stack = await mount({ initial: { center: [0, 0], zoom: 2, bearing: 0, pitch: 30 } });
		const { map, rerender, uncaught } = stack;

		await rerender({
			constraints: {
				minZoom: 4,
				maxPitch: 10,
				maxBounds: [
					[10, 10],
					[20, 20]
				]
			}
		});
		await vi.waitFor(() => expect(map.isMoving()).toBe(false), WAIT);
		await settle();

		const center = map.getCenter();
		expect(map.getZoom()).toBeGreaterThanOrEqual(4);
		expect(center.lng).toBeGreaterThanOrEqual(10);
		expect(stack.camera.zoom).toBeCloseTo(map.getZoom(), 5);
		expect(stack.camera.pitch).toBeCloseTo(10, 5);
		expect((stack.camera.center as [number, number])[0]).toBeCloseTo(center.lng, 5);
		expect((stack.camera.center as [number, number])[1]).toBeCloseTo(center.lat, 5);
		expect(uncaught.messages()).toEqual([]);
	});

	it('leaves the bound camera at the limit when it was created outside it', async () => {
		const stack = await mount({
			initial: { center: [0, 0], zoom: 1, bearing: 0, pitch: 0 },
			constraints: { minZoom: 3 }
		});
		const { map, uncaught } = stack;
		await vi.waitFor(() => expect(map.isMoving()).toBe(false), WAIT);
		await settle();

		expect(map.getZoom()).toBeCloseTo(3, 5);
		expect(stack.camera.zoom).toBeCloseTo(3, 5);
		expect(uncaught.messages()).toEqual([]);
	});

	// MapLibre documents this form from 6.16. 6.10 takes it too and limits the
	// latitude alone in mercator; what it does not do there is wrap the centre
	// at the antimeridian, which these specs do not reach.
	it('limits the latitude alone when the longitude goes from -Infinity to Infinity', async () => {
		const { map, rerender, errors, uncaught } = await mount();

		await rerender({ constraints: { maxBounds: [-Infinity, -40, Infinity, 40] } });

		expect(map.getMaxBounds()?.toArray()).toEqual([
			[-Infinity, -40],
			[Infinity, 40]
		]);
		map.jumpTo({ center: [170, 0] });
		expect(map.getCenter().lng).toBeCloseTo(170, 5);
		map.jumpTo({ center: [0, 80] });
		expect(map.getCenter().lat).toBeLessThan(40);
		expect(errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});
});
