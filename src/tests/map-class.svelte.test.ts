import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { StyleSpecification } from 'maplibre-gl';
import MapLibre from '#lib/components/MapLibre.svelte';
import { WAIT } from './fixtures/lifecycle.js';

/**
 * Issue #80. The map's container is the element MapLibre builds the map in,
 * and MapLibre keeps classes of its own on it: `maplibregl-map`, and others
 * while a control or a handler needs one. Writing `class` on it replaced them
 * whenever the prop changed, as it did on a marker (#78). The library's own
 * `maplibrex-map`, and Svelte's class for the rule that sizes the container,
 * must stay too.
 */

const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

/** Class changes are applied in the update that makes them. */
const APPLIED = { timeout: 3_000 } as const;

async function mount(className?: string) {
	const screen = await render(MapLibre, {
		mapStyle: emptyStyle,
		class: className,
		style: 'width: 400px; height: 300px'
	});
	const element = screen.container.querySelector<HTMLElement>('[data-maplibrex="map"]')!;
	await vi.waitFor(() => expect(element.classList).toContain('maplibregl-map'), WAIT);

	return { ...screen, element };
}

/** Its classes, split into the library's, MapLibre's and the app's. */
function classesOf(element: Element): { library: string[]; maplibre: string[]; app: string[] } {
	const names = [...element.classList].sort();
	const library = (name: string) => name === 'maplibrex-map' || name.startsWith('svelte-');
	return {
		library: names.filter(library),
		maplibre: names.filter((name) => name.startsWith('maplibregl-')),
		app: names.filter((name) => !library(name) && !name.startsWith('maplibregl-'))
	};
}

describe('class on the map (#80)', () => {
	it("is on the container beside the library's class and MapLibre's", async () => {
		const { element } = await mount('shop-map');

		const classes = classesOf(element);
		expect(classes.library).toContain('maplibrex-map');
		expect(classes.maplibre).toEqual(['maplibregl-map']);
		expect(classes.app).toEqual(['shop-map']);
		// Each name once.
		expect(element.getAttribute('class')!.trim().split(/\s+/)).toHaveLength(
			element.classList.length
		);
	});

	it("keeps the library's and MapLibre's classes when it changes", async () => {
		const { element, rerender } = await mount('shop-map');
		const before = classesOf(element);

		await rerender({ class: 'store-map' });

		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({
				library: before.library,
				maplibre: before.maplibre,
				app: ['store-map']
			});
		}, APPLIED);
	});

	it('adds and removes each of several space-separated classes', async () => {
		const { element, rerender } = await mount('shop-map  wide');
		const before = classesOf(element);
		expect(before.app).toEqual(['shop-map', 'wide']);

		await rerender({ class: 'wide dark' });

		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({
				library: before.library,
				maplibre: before.maplibre,
				app: ['dark', 'wide']
			});
		}, APPLIED);
	});

	it("takes the app's classes off when unset, and puts new ones on after", async () => {
		const { element, rerender } = await mount('shop-map');
		const before = classesOf(element);

		await rerender({ class: undefined });
		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({ ...before, app: [] });
		}, APPLIED);

		await rerender({ class: 'store-map' });
		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({ ...before, app: ['store-map'] });
		}, APPLIED);
	});

	it('starts with none when unset, and adds one given later', async () => {
		const { element, rerender } = await mount();
		const before = classesOf(element);
		expect(before.app).toEqual([]);

		await rerender({ class: 'shop-map' });

		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({ ...before, app: ['shop-map'] });
		}, APPLIED);
	});

	// The first class is rendered with the markup, beside `style`, which Svelte
	// writes again when it changes: that must not bring the first class back.
	it('keeps a changed class when style changes after it', async () => {
		const { element, rerender } = await mount('shop-map');
		const before = classesOf(element);
		await rerender({ class: 'store-map' });
		await vi.waitFor(() => expect(classesOf(element).app).toEqual(['store-map']), APPLIED);

		await rerender({ style: 'width: 400px; height: 280px' });

		await vi.waitFor(() => expect(element.style.height).toBe('280px'), APPLIED);
		expect(classesOf(element)).toEqual({ ...before, app: ['store-map'] });
	});

	it('keeps a class MapLibre adds while the map runs', async () => {
		const { element, rerender } = await mount('shop-map');
		// What the box zoom handler does while a box is drawn.
		element.classList.add('maplibregl-crosshair');

		await rerender({ class: 'store-map' });

		await vi.waitFor(() => {
			expect(classesOf(element).maplibre).toEqual(['maplibregl-crosshair', 'maplibregl-map']);
			expect(classesOf(element).app).toEqual(['store-map']);
		}, APPLIED);
	});
});
