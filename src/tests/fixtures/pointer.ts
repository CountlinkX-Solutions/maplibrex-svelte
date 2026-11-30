import { expect, vi } from 'vitest';
import type { LngLatLike, Map as MapLibreMap } from 'maplibre-gl';
import { WAIT } from './lifecycle.js';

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

/** The ids of the layers of `features`, in the order they came. */
export function layersOf(features: ReadonlyArray<{ layer: { id: string } }>): string[] {
	return features.map((feature) => feature.layer.id);
}
