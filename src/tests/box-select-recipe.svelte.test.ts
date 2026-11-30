import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Feature, FeatureCollection, Point } from 'geojson';
import type { LngLatLike, Map as MapLibreMap } from 'maplibre-gl';
import BoxSelectStack from './fixtures/BoxSelectStack.svelte';
import { WAIT, createMapErrorLog, settle } from './fixtures/lifecycle.js';
import { waitForRendered } from './fixtures/pointer.js';

/**
 * Issue #36: the box-select recipe of the docs works as written. A drag with
 * Shift held draws a box, and on release selects the features drawn inside
 * it, marked with `<FeatureState>`; it neither pans the map nor zooms to the
 * box, and a plain drag still pans. Issue #83: the recipe makes no call to
 * MapLibre; the box query goes through `query` of a `<FeatureEvents>`.
 */

function place(name: string, coordinates: [number, number]): Feature<Point, { name: string }> {
	return { type: 'Feature', properties: { name }, geometry: { type: 'Point', coordinates } };
}

// Three points around the centre of a 320 by 240 map at zoom 2, where ten
// degrees of longitude are about 57 pixels, and one outside the box below.
const data: FeatureCollection<Point, { name: string }> = {
	type: 'FeatureCollection',
	features: [place('a', [-10, 0]), place('b', [0, 0]), place('c', [10, 0]), place('d', [20, 12])]
};

function clientPoint(map: MapLibreMap, lngLat: LngLatLike) {
	const box = map.getCanvasContainer().getBoundingClientRect();
	const point = map.project(lngLat);
	return { clientX: box.left + point.x, clientY: box.top + point.y };
}

/**
 * A mouse pressed at `from`, moved to `to` in a few steps and released there,
 * with the pointer and mouse events a browser fires, on the map's canvas.
 * `releaseOn` takes the release elsewhere, as off the map.
 */
function dragMouse(
	map: MapLibreMap,
	from: LngLatLike,
	to: LngLatLike,
	{ shiftKey = false, releaseOn }: { shiftKey?: boolean; releaseOn?: Element } = {}
): void {
	const canvas = map.getCanvas();
	const start = clientPoint(map, from);
	const end = clientPoint(map, to);
	const mouse = (type: string, at: { clientX: number; clientY: number }, buttons: number) =>
		new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons, shiftKey, ...at });

	canvas.dispatchEvent(
		new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', ...start })
	);
	canvas.dispatchEvent(mouse('mousedown', start, 1));
	for (const step of [0.25, 0.5, 0.75, 1]) {
		const at = {
			clientX: start.clientX + (end.clientX - start.clientX) * step,
			clientY: start.clientY + (end.clientY - start.clientY) * step
		};
		canvas.dispatchEvent(
			new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', ...at })
		);
		canvas.dispatchEvent(mouse('mousemove', at, 1));
	}
	(releaseOn ?? canvas).dispatchEvent(mouse('mouseup', end, 0));
}

async function mountBoxSelect() {
	let map: MapLibreMap | null = null;
	let selected: Array<string | number> = [];
	const errors = createMapErrorLog();

	const screen = await render(BoxSelectStack, {
		data,
		onmap: (instance: MapLibreMap) => {
			map = instance;
		},
		onselect: (ids: Array<string | number>) => {
			selected = ids;
		},
		onerror: errors.onerror
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	const ready = map as unknown as MapLibreMap;
	await waitForRendered(ready, [
		['places-dots', [-10, 0]],
		['places-dots', [20, 12]]
	]);
	await settle();

	return { screen, map: ready, errors, selected: () => selected };
}

describe('the box-select recipe (#36)', () => {
	it('selects the features drawn in a box dragged with Shift, without moving the camera', async () => {
		const { map, errors, selected } = await mountBoxSelect();
		const center = map.getCenter();
		const zoom = map.getZoom();

		// From the north-east corner to the south-west one: the box has no
		// required direction.
		dragMouse(map, [15, 6], [-15, -6], { shiftKey: true });
		await vi.waitFor(() => expect(selected().length).toBeGreaterThan(0), WAIT);
		await settle();

		expect([...selected()].sort()).toEqual(['a', 'b', 'c']);
		for (const id of ['a', 'b', 'c']) {
			expect(map.getFeatureState({ source: 'places', id })).toEqual({ selected: true });
		}
		expect(map.getFeatureState({ source: 'places', id: 'd' })).toEqual({});
		// Neither a pan nor MapLibre's own Shift-drag box zoom.
		expect(map.getCenter().lng).toBeCloseTo(center.lng, 9);
		expect(map.getCenter().lat).toBeCloseTo(center.lat, 9);
		expect(map.getZoom()).toBe(zoom);
		expect(errors.messages()).toEqual([]);
	});

	it('draws the box from the press, and removes it when the drag is released off the map', async () => {
		const { screen, map } = await mountBoxSelect();
		const box = () => screen.container.querySelector('[data-testid="box"]');

		dragMouse(map, [-5, 5], [5, -5], { shiftKey: true, releaseOn: document.body });
		// Released off the map: the box goes, and nothing is selected.
		await settle();
		expect(box()).toBeNull();

		const canvas = map.getCanvas();
		const at = clientPoint(map, [-5, 5]);
		canvas.dispatchEvent(
			new MouseEvent('mousedown', { bubbles: true, button: 0, buttons: 1, shiftKey: true, ...at })
		);
		await settle();
		expect(box()).not.toBeNull();
	});

	it('leaves a plain drag to pan the map', async () => {
		const { map, selected } = await mountBoxSelect();
		const center = map.getCenter();

		dragMouse(map, [0, 0], [-15, -6]);
		await vi.waitFor(() => expect(map.getCenter().lng).not.toBeCloseTo(center.lng, 3), WAIT);
		expect(selected()).toEqual([]);
	});
});
