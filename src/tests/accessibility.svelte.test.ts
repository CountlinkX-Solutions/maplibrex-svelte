import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import MapA11yStack from './fixtures/MapA11yStack.svelte';
import MarkerA11yStack from './fixtures/MarkerA11yStack.svelte';
import { WAIT, settle } from './fixtures/lifecycle.js';

/**
 * Issue #29. MapLibre makes its canvas the map's focusable element, a
 * `region` named from its locale ("Map" in English), on 6.10 and 6.19 alike,
 * and gives a custom marker element no role, name or keys. The map's ARIA
 * props go to that canvas; a marker's go to its element, and its `tabindex`
 * makes Enter and Space do what a click does. Popups and reduced motion are
 * MapLibre's, pinned here because the accessibility guide describes them.
 */

/** Attributes are written in the update that sets them. */
const WRITTEN = { timeout: 5_000 } as const;

async function mountMap(props: ComponentProps<typeof MapA11yStack> = {}) {
	let map: MapLibreMap | null = null;
	const screen = await render(MapA11yStack, {
		...props,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);

	return { ...screen, map: map as unknown as MapLibreMap };
}

async function mountMarker(props: ComponentProps<typeof MarkerA11yStack> = {}) {
	let map: MapLibreMap | null = null;
	const screen = await render(MarkerA11yStack, {
		...props,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	const mounted = map as unknown as MapLibreMap;
	await vi.waitFor(() => expect(markerElement(mounted)).not.toBeNull(), WAIT);

	return { ...screen, map: mounted };
}

function markerElement(map: MapLibreMap): HTMLElement {
	return map.getContainer().querySelector<HTMLElement>('.maplibregl-marker')!;
}

function attributes(element: Element, names: readonly string[]): Record<string, string | null> {
	return Object.fromEntries(names.map((name) => [name, element.getAttribute(name)]));
}

const MAP_ATTRIBUTES = ['aria-label', 'aria-labelledby', 'aria-describedby', 'role'] as const;
const MARKER_ATTRIBUTES = ['aria-label', 'role', 'tabindex'] as const;

describe('the map', () => {
	it('keeps the name, role and focus MapLibre gives its canvas when given none', async () => {
		const { map } = await mountMap();

		expect(attributes(map.getCanvas(), [...MAP_ATTRIBUTES, 'tabindex'])).toEqual({
			'aria-label': 'Map',
			'aria-labelledby': null,
			'aria-describedby': null,
			role: 'region',
			tabindex: '0'
		});
		expect(attributes(map.getContainer(), MAP_ATTRIBUTES)).toEqual({
			'aria-label': null,
			'aria-labelledby': null,
			'aria-describedby': null,
			role: null
		});
	});

	it("names the canvas from options.locale, MapLibre's own route", async () => {
		const { map } = await mountMap({ options: { locale: { 'Map.Title': 'Karte' } } });

		expect(map.getCanvas().getAttribute('aria-label')).toBe('Karte');
	});

	it('puts aria-label, aria-labelledby, aria-describedby and role on the canvas, not the container', async () => {
		const { map } = await mountMap({
			label: 'Stores near you',
			labelledby: 'map-heading',
			describedby: 'map-keys',
			role: 'application'
		});

		await vi.waitFor(() => {
			expect(attributes(map.getCanvas(), MAP_ATTRIBUTES)).toEqual({
				'aria-label': 'Stores near you',
				'aria-labelledby': 'map-heading',
				'aria-describedby': 'map-keys',
				role: 'application'
			});
		}, WRITTEN);
		expect(attributes(map.getContainer(), MAP_ATTRIBUTES)).toEqual({
			'aria-label': null,
			'aria-labelledby': null,
			'aria-describedby': null,
			role: null
		});
	});

	it("follows changes on the same canvas, and unset gives back MapLibre's own", async () => {
		const { map, rerender } = await mountMap({
			label: 'Stores',
			labelledby: 'map-heading',
			role: 'application'
		});
		const canvas = map.getCanvas();
		await vi.waitFor(() => expect(canvas.getAttribute('aria-label')).toBe('Stores'), WRITTEN);

		await rerender({ label: 'Stores and depots', labelledby: 'map-heading', role: 'application' });
		await vi.waitFor(
			() => expect(canvas.getAttribute('aria-label')).toBe('Stores and depots'),
			WRITTEN
		);

		await rerender({ label: undefined, labelledby: undefined, role: undefined });
		await vi.waitFor(() => {
			expect(attributes(canvas, MAP_ATTRIBUTES)).toEqual({
				'aria-label': 'Map',
				'aria-labelledby': null,
				'aria-describedby': null,
				role: 'region'
			});
		}, WRITTEN);
		expect(map.getCanvas() === canvas).toBe(true);
	});
});

describe('a marker', () => {
	it('leaves custom content without a role, a name or a tab stop, as MapLibre does', async () => {
		const { map } = await mountMarker();

		expect(attributes(markerElement(map), MARKER_ATTRIBUTES)).toEqual({
			'aria-label': null,
			role: null,
			tabindex: null
		});
	});

	it('puts aria-label, role and tabindex on the marker element', async () => {
		const { map } = await mountMarker({ label: 'Main street store', role: 'button', tabindex: 0 });

		await vi.waitFor(() => {
			expect(attributes(markerElement(map), MARKER_ATTRIBUTES)).toEqual({
				'aria-label': 'Main street store',
				role: 'button',
				tabindex: '0'
			});
		}, WRITTEN);
	});

	it("replaces the default pin's name and keeps a role given for it", async () => {
		const { map, rerender } = await mountMarker({
			custom: false,
			label: 'Main street store',
			role: 'link'
		});
		await vi.waitFor(() => {
			expect(attributes(markerElement(map), ['aria-label', 'role'])).toEqual({
				'aria-label': 'Main street store',
				role: 'link'
			});
		}, WRITTEN);

		// MapLibre sets the role of a default pin it manages whenever dragging changes.
		await rerender({ custom: false, label: 'Main street store', role: 'link', draggable: true });
		await settle();

		expect(markerElement(map).getAttribute('role')).toBe('link');
	});

	it("gives a default pin MapLibre's own name back when aria-label is unset", async () => {
		const { map, rerender } = await mountMarker({ custom: false, label: 'Main street store' });
		await vi.waitFor(
			() => expect(markerElement(map).getAttribute('aria-label')).toBe('Main street store'),
			WRITTEN
		);

		await rerender({ custom: false, label: undefined });

		await vi.waitFor(
			() => expect(markerElement(map).getAttribute('aria-label')).toBe('Map marker'),
			WRITTEN
		);
	});

	it('is reached with Tab from the canvas once it has a tabindex', async () => {
		const { map } = await mountMarker({ tabindex: 0 });
		await vi.waitFor(() => expect(markerElement(map).getAttribute('tabindex')).toBe('0'), WRITTEN);

		map.getCanvas().focus();
		await userEvent.tab();

		expect(document.activeElement === markerElement(map)).toBe(true);
	});

	it('runs onclick on Enter and on Space, as a click does', async () => {
		const clicks: MouseEvent[] = [];
		const mapClicks: unknown[] = [];
		const { map } = await mountMarker({
			tabindex: 0,
			onmarkerclick: (event) => clicks.push(event.originalEvent),
			onmapclick: (event) => mapClicks.push(event)
		});
		await vi.waitFor(() => expect(markerElement(map).getAttribute('tabindex')).toBe('0'), WRITTEN);

		markerElement(map).focus();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(clicks).toHaveLength(1), WRITTEN);
		await userEvent.keyboard(' ');
		await vi.waitFor(() => expect(clicks).toHaveLength(2), WRITTEN);

		expect(clicks.every((event) => event instanceof MouseEvent && event.type === 'click')).toBe(
			true
		);
		// It is not a click on the map, which has no point to be at.
		expect(mapClicks).toHaveLength(0);
	});

	it('opens and closes a nested popup once per Enter, beside onclick', async () => {
		const seen: string[] = [];
		const { map } = await mountMarker({
			tabindex: 0,
			withPopup: true,
			onmarkerclick: () => seen.push('click'),
			onpopupopen: () => seen.push('open'),
			onpopupclose: () => seen.push('close')
		});
		await vi.waitFor(() => expect(markerElement(map).getAttribute('tabindex')).toBe('0'), WRITTEN);

		markerElement(map).focus();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(seen).toEqual(['click', 'open']), WRITTEN);
		// MapLibre moves focus into a popup as it opens.
		expect(document.activeElement?.closest('.maplibregl-popup')).not.toBeNull();

		markerElement(map).focus();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(seen).toEqual(['click', 'open', 'click', 'close']), WRITTEN);
	});

	it("keeps MapLibre's own Enter for a nested popup when it has no tabindex", async () => {
		const seen: string[] = [];
		const { map } = await mountMarker({
			withPopup: true,
			onmarkerclick: () => seen.push('click'),
			onpopupopen: () => seen.push('open')
		});
		// MapLibre makes a marker with a popup focusable itself.
		await vi.waitFor(() => expect(markerElement(map).getAttribute('tabindex')).toBe('0'), WRITTEN);

		markerElement(map).focus();
		await userEvent.keyboard('{Enter}');

		await vi.waitFor(() => expect(seen).toEqual(['open']), WRITTEN);
	});

	it('leaves a key pressed on a button inside the content to that button', async () => {
		let clicks = 0;
		const { map } = await mountMarker({
			innerButton: true,
			tabindex: -1,
			onmarkerclick: () => (clicks += 1)
		});
		const button = map
			.getContainer()
			.querySelector<HTMLButtonElement>('[data-testid="inner-button"]')!;

		button.focus();
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(clicks).toBe(1), WRITTEN);
		await settle();

		expect(clicks).toBe(1);
	});

	it('changes aria-label in place, so focus stays on the marker', async () => {
		const { map, rerender } = await mountMarker({ tabindex: 0, label: 'Main street store' });
		await vi.waitFor(
			() => expect(markerElement(map).getAttribute('aria-label')).toBe('Main street store'),
			WRITTEN
		);
		const element = markerElement(map);
		element.focus();

		await rerender({ tabindex: 0, label: 'Main street store, selected' });

		await vi.waitFor(
			() => expect(element.getAttribute('aria-label')).toBe('Main street store, selected'),
			WRITTEN
		);
		expect(document.activeElement === element).toBe(true);
	});
});

describe('a popup', () => {
	it('focuses the first focusable element it holds when it opens, and labels its close button', async () => {
		const { map, rerender } = await mountMap();

		await rerender({ popupOpen: true });

		const action = await vi.waitFor(() => {
			const found = map.getContainer().querySelector('[data-testid="popup-action"]');
			expect(found).not.toBeNull();
			return found;
		}, WAIT);
		await vi.waitFor(() => expect(document.activeElement === action).toBe(true), WRITTEN);
		const close = map.getContainer().querySelector('.maplibregl-popup-close-button')!;
		expect(close.getAttribute('aria-label')).toBe('Close popup');
		// Last in the popup, so Tab reaches the content first.
		expect(close.nextElementSibling).toBeNull();
	});

	it('stays open on Escape, and gives focus back to nothing when it closes', async () => {
		const { map } = await mountMarker({ tabindex: 0, withPopup: true });
		await vi.waitFor(() => expect(markerElement(map).getAttribute('tabindex')).toBe('0'), WRITTEN);
		markerElement(map).focus();
		await userEvent.keyboard('{Enter}');
		const close = await vi.waitFor(() => {
			const found = map.getContainer().querySelector('.maplibregl-popup-close-button');
			expect(found).not.toBeNull();
			return found;
		}, WRITTEN);
		await vi.waitFor(() => expect(document.activeElement === close).toBe(true), WRITTEN);

		await userEvent.keyboard('{Escape}');
		await settle();
		expect(map.getContainer().querySelector('.maplibregl-popup')).not.toBeNull();

		await userEvent.keyboard('{Enter}');
		await vi.waitFor(
			() => expect(map.getContainer().querySelector('.maplibregl-popup')).toBeNull(),
			WRITTEN
		);
		expect(document.activeElement === document.body).toBe(true);
	});

	it('leaves focus where it is with focusAfterOpen={false}', async () => {
		const { map, rerender } = await mountMap({ focusAfterOpen: false });

		await rerender({ focusAfterOpen: false, popupOpen: true });

		await vi.waitFor(
			() => expect(map.getContainer().querySelector('.maplibregl-popup')).not.toBeNull(),
			WAIT
		);
		await settle();
		expect(document.activeElement?.closest('.maplibregl-popup')).toBeNull();
	});
});

describe('reduced motion', () => {
	async function reduceMotion() {
		await cdp().send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		onTestFinished(async () => {
			await cdp().send('Emulation.setEmulatedMedia', { features: [] });
		});
		expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);
	}

	for (const cameraMode of ['ease', 'fly'] as const) {
		it(`makes a camera prop change instant under prefers-reduced-motion, with cameraMode '${cameraMode}'`, async () => {
			await reduceMotion();
			const { map, rerender } = await mountMap({ cameraMode });

			await rerender({ cameraMode, zoom: 5 });
			await settle();

			expect(map.isMoving()).toBe(false);
			expect(map.getZoom()).toBeCloseTo(5, 6);
		});
	}

	it('animates the same change without it', async () => {
		const { map, rerender } = await mountMap({ cameraMode: 'ease' });
		const moving = new Promise<void>((resolve) => map.once('move', () => resolve()));

		await rerender({ cameraMode: 'ease', zoom: 5 });
		await moving;

		expect(map.isMoving()).toBe(true);
	});
});
