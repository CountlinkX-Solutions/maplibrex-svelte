import { expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import type { LngLatLike, Map as MapLibreMap } from 'maplibre-gl';
import InteractionStack from './InteractionStack.svelte';
import { WAIT, createMapErrorLog, settle } from './lifecycle.js';

/**
 * Pointer input for browser tests, dispatched on the canvas of a real map in
 * the order a browser fires it: the pointer event first, then the mouse event
 * it is compatible with. MapLibre reads the mouse events, through the canvas
 * container they bubble to.
 */

function clientPoint(map: MapLibreMap, lngLat: LngLatLike): { clientX: number; clientY: number } {
	const box = map.getCanvasContainer().getBoundingClientRect();
	const point = map.project(lngLat);
	return { clientX: box.left + point.x, clientY: box.top + point.y };
}

function dispatch(map: MapLibreMap, event: Event): void {
	map.getCanvas().dispatchEvent(event);
}

function pointer(type: string, pointerType: string, at: { clientX: number; clientY: number }) {
	return new PointerEvent(type, { bubbles: true, cancelable: true, pointerType, ...at });
}

function mouse(type: string, at: { clientX: number; clientY: number }, init: MouseEventInit = {}) {
	return new MouseEvent(type, { bubbles: true, cancelable: true, ...at, ...init });
}

/** A mouse moving to `lngLat`. */
export function moveMouse(map: MapLibreMap, lngLat: LngLatLike): void {
	const at = clientPoint(map, lngLat);
	dispatch(map, pointer('pointermove', 'mouse', at));
	dispatch(map, mouse('mousemove', at));
}

/** A mouse click at `lngLat`, without moving between press and release. */
export function clickMouse(map: MapLibreMap, lngLat: LngLatLike): void {
	const at = clientPoint(map, lngLat);
	dispatch(map, pointer('pointerdown', 'mouse', at));
	dispatch(map, mouse('mousedown', at, { button: 0, buttons: 1 }));
	dispatch(map, pointer('pointerup', 'mouse', at));
	dispatch(map, mouse('mouseup', at, { button: 0 }));
	dispatch(map, mouse('click', at, { button: 0 }));
}

/**
 * The primary mouse pointer moving to `lngLat`, as pointer events alone with
 * `isPrimary` set, as a browser fires them: Terra Draw reads pointer events
 * on the canvas and ignores one that is not primary, which `moveMouse` and
 * `clickMouse` dispatch.
 */
export function movePointer(map: MapLibreMap, lngLat: LngLatLike): void {
	const at = clientPoint(map, lngLat);
	dispatch(map, primary('pointermove', at, { button: -1, buttons: 0 }));
}

/** The primary mouse pointer moving to `lngLat`, pressed and released there. */
export function clickPointer(map: MapLibreMap, lngLat: LngLatLike): void {
	const at = clientPoint(map, lngLat);
	dispatch(map, primary('pointermove', at, { button: -1, buttons: 0 }));
	dispatch(map, primary('pointerdown', at, { button: 0, buttons: 1 }));
	dispatch(map, primary('pointerup', at, { button: 0, buttons: 0 }));
}

function primary(type: string, at: { clientX: number; clientY: number }, init: PointerEventInit) {
	return new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		pointerId: 1,
		pointerType: 'mouse',
		isPrimary: true,
		...at,
		...init
	});
}

/** The mouse leaving the map for the page around it. */
export function leaveMap(map: MapLibreMap): void {
	dispatch(map, mouse('mouseout', { clientX: 0, clientY: 0 }, { relatedTarget: document.body }));
}

/** A finger touching down at `lngLat`, before it lifts. */
export function touchDown(map: MapLibreMap, lngLat: LngLatLike): void {
	dispatch(map, pointer('pointerdown', 'touch', clientPoint(map, lngLat)));
}

/**
 * A tap at `lngLat`: the touch, then the mouse events a browser emulates
 * after it, a move to the tapped point among them.
 */
export function tap(map: MapLibreMap, lngLat: LngLatLike): void {
	const at = clientPoint(map, lngLat);
	dispatch(map, pointer('pointerdown', 'touch', at));
	dispatch(map, pointer('pointerup', 'touch', at));
	dispatch(map, mouse('mousemove', at));
	dispatch(map, mouse('mousedown', at, { button: 0, buttons: 1 }));
	dispatch(map, mouse('mouseup', at, { button: 0 }));
	dispatch(map, mouse('click', at, { button: 0 }));
}

/**
 * Waits until each layer draws a feature at its point: GeoJSON is tiled in
 * a worker, so a layer in the style has nothing to hit until its tiles are in.
 */
export async function waitForRendered(
	map: MapLibreMap,
	targets: Array<[layer: string, lngLat: LngLatLike]>
): Promise<void> {
	await vi.waitFor(() => {
		for (const [layer, lngLat] of targets) {
			const hit = map.queryRenderedFeatures(map.project(lngLat), { layers: [layer] });
			expect(hit.length, `features of "${layer}" at ${JSON.stringify(lngLat)}`).toBeGreaterThan(0);
		}
	}, WAIT);
}

/** Points of the geometry of `InteractionStack`. */
export const AT = {
	/** Feature 1 of `cells-fill`, alone. */
	cell1: [-25, 0],
	/** Feature 2 of `cells-fill`, alone. */
	cell2: [-5, 0],
	/** Feature 7 of `overlay-fill` above feature 2 of `cells-fill`. */
	both: [10, 0],
	/** Feature 7 of `overlay-fill`, alone. */
	overlay: [30, 0],
	/** No feature. */
	nothing: [70, 0]
} as const satisfies Record<string, LngLatLike>;

export type InteractionProps = Partial<ComponentProps<typeof InteractionStack>>;

/**
 * Mounts `InteractionStack` and waits until both layers draw their features,
 * with the map's errors collected. `rerender` merges props into the current
 * ones and lets the update settle.
 */
export async function mountInteraction(props: InteractionProps = {}) {
	let map: MapLibreMap | null = null;
	const errors = createMapErrorLog();

	let current: InteractionProps = {
		...props,
		onerror: errors.onerror,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	};
	const screen = await render(InteractionStack, current);
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	const ready = map as unknown as MapLibreMap;
	await waitForRendered(ready, [
		['cells-fill', AT.cell1],
		['overlay-fill', AT.overlay]
	]);
	await settle();

	const rerender = async (next: InteractionProps) => {
		current = { ...current, ...next };
		await screen.rerender(current);
		await settle();
	};

	return { rerender, errors, map: ready };
}

/** The ids of the layers of `features`, in the order they came. */
export function layersOf(features: ReadonlyArray<{ layer: { id: string } }>): string[] {
	return features.map((feature) => feature.layer.id);
}
