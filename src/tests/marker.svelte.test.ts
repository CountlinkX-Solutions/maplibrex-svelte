import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import ClassStack from './fixtures/ClassStack.svelte';
import MarkerStack from './fixtures/MarkerStack.svelte';
import { settle } from './fixtures/lifecycle.js';

/**
 * Regression cover for a real defect: `<Marker>` decided to use a custom
 * element from the presence of `children`, so a nested `<Popup>` counted as
 * marker markup. The default pin was replaced by an element holding only the
 * popup's hidden holder, which measured 0x0 — an invisible marker, produced by
 * the exact pattern the README documents.
 */

const WAIT = { timeout: 15_000 } as const;

async function mountMarkers() {
	let map: MapLibreMap | null = null;

	const screen = await render(MarkerStack, {
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});

	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);

	return { screen, map: map as unknown as MapLibreMap };
}

function markerElements(map: MapLibreMap): HTMLElement[] {
	return [...map.getContainer().querySelectorAll<HTMLElement>('.maplibregl-marker')];
}

describe('marker with an attached popup', () => {
	it('keeps the default pin, which must have real size', async () => {
		const { map } = await mountMarkers();
		const [pin] = markerElements(map);

		const box = pin.getBoundingClientRect();

		expect(box.width).toBeGreaterThan(0);
		expect(box.height).toBeGreaterThan(0);
	});

	it('renders the default pin as MapLibre svg, not as an empty wrapper', async () => {
		const { map } = await mountMarkers();
		const [pin] = markerElements(map);

		expect(pin.querySelector('svg')).not.toBeNull();
	});

	it('opens the attached popup when the pin is clicked', async () => {
		const { map } = await mountMarkers();
		const [pin] = markerElements(map);

		expect(map.getContainer().querySelector('.maplibregl-popup')).toBeNull();

		pin.click();

		await vi.waitFor(
			() => expect(map.getContainer().querySelector('[data-testid="pin-popup"]')).not.toBeNull(),
			WAIT
		);
	});
});

describe('marker with a content snippet', () => {
	it('uses the snippet as the marker element instead of the pin', async () => {
		const { map } = await mountMarkers();
		const custom = markerElements(map)[1];

		expect(custom.querySelector('[data-testid="custom-content"]')).not.toBeNull();
		expect(custom.querySelector('svg')).toBeNull();
	});

	it('applies the class prop to the custom element', async () => {
		const { map } = await mountMarkers();
		const custom = markerElements(map)[1];

		expect(custom.classList.contains('custom-marker')).toBe(true);
	});
});

/**
 * Issue #78. With `content`, the element that holds it is the marker element,
 * and MapLibre keeps classes of its own on it, `maplibregl-marker` and the
 * anchor's among them, which its stylesheet positions the marker by. Writing
 * `class` on that element replaced them whenever the prop changed.
 */

async function mountClassed(props: ComponentProps<typeof ClassStack> = {}) {
	let map: MapLibreMap | null = null;
	const screen = await render(ClassStack, {
		...props,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	await vi.waitFor(() => expect(classedMarker().classList).toContain('maplibregl-marker'), WAIT);

	return { ...screen, map: map as unknown as MapLibreMap };
}

/** The marker element: the element that holds the content. */
function classedMarker(): HTMLElement {
	return document.querySelector('[data-testid="class-marker"]')!.parentElement!;
}

/** Its classes, split into MapLibre's and the app's. */
function classesOf(element: Element): { maplibre: string[]; app: string[] } {
	const names = [...element.classList].sort();
	return {
		maplibre: names.filter((name) => name.startsWith('maplibregl-')),
		app: names.filter((name) => !name.startsWith('maplibregl-'))
	};
}

/** Where the marker is drawn, and the transform MapLibre puts it there with. */
function placement(element: HTMLElement) {
	const { x, y, width, height } = element.getBoundingClientRect();
	return { x, y, width, height, transform: element.style.transform };
}

/** Class changes are applied in the update that makes them. */
const APPLIED = { timeout: 3_000 } as const;

describe('class on a marker with content (#78)', () => {
	it("is added beside MapLibre's classes when the marker mounts", async () => {
		await mountClassed({ markerClass: 'store' });

		expect(classesOf(classedMarker())).toEqual({
			maplibre: ['maplibregl-marker', 'maplibregl-marker-anchor-center'],
			app: ['store']
		});
	});

	it("keeps MapLibre's classes, and the marker where it is, when it changes", async () => {
		const { rerender } = await mountClassed({ markerClass: 'store' });
		const element = classedMarker();
		const before = { classes: classesOf(element).maplibre, placement: placement(element) };

		await rerender({ markerClass: 'shop' });
		await settle();

		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({ maplibre: before.classes, app: ['shop'] });
			expect(placement(element)).toEqual(before.placement);
		}, APPLIED);
	});

	it('adds and removes each of several space-separated classes', async () => {
		const { rerender } = await mountClassed({ markerClass: 'store  open' });
		const element = classedMarker();
		expect(classesOf(element).app).toEqual(['open', 'store']);

		await rerender({ markerClass: 'open selected' });

		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({
				maplibre: ['maplibregl-marker', 'maplibregl-marker-anchor-center'],
				app: ['open', 'selected']
			});
		}, APPLIED);
	});

	it("takes the app's classes off when unset, and puts new ones on after", async () => {
		const { rerender } = await mountClassed({ markerClass: 'store' });
		const element = classedMarker();

		await rerender({ markerClass: undefined });
		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({
				maplibre: ['maplibregl-marker', 'maplibregl-marker-anchor-center'],
				app: []
			});
		}, APPLIED);

		await rerender({ markerClass: 'shop' });
		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({
				maplibre: ['maplibregl-marker', 'maplibregl-marker-anchor-center'],
				app: ['shop']
			});
		}, APPLIED);
	});

	it('starts with none when unset, and adds one given later', async () => {
		const { rerender } = await mountClassed();
		const element = classedMarker();
		expect(classesOf(element).app).toEqual([]);

		await rerender({ markerClass: 'shop' });

		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({
				maplibre: ['maplibregl-marker', 'maplibregl-marker-anchor-center'],
				app: ['shop']
			});
		}, APPLIED);
	});

	it("keeps the app's classes on a marker built again for a constructor-only prop", async () => {
		const { rerender } = await mountClassed({ markerClass: 'store' });
		const element = classedMarker();

		await rerender({ markerClass: 'store', markerAnchor: 'top' });

		await vi.waitFor(() => {
			expect(classesOf(element)).toEqual({
				maplibre: ['maplibregl-marker', 'maplibregl-marker-anchor-top'],
				app: ['store']
			});
		}, APPLIED);
	});
});

describe('class on a custom control', () => {
	// MapLibre adds no class to a control's element, so the component writes
	// the whole list, `maplibregl-ctrl` included, and a change keeps it.
	it('keeps maplibregl-ctrl and its corner when it changes', async () => {
		const { rerender } = await mountClassed({ controlClass: 'tools' });
		const element = document.querySelector('[data-testid="class-control"]')!.parentElement!;
		expect([...element.classList].sort()).toEqual(['maplibregl-ctrl', 'tools']);

		await rerender({ controlClass: 'tools wide' });

		await vi.waitFor(() => {
			expect([...element.classList].sort()).toEqual(['maplibregl-ctrl', 'tools', 'wide']);
			expect(element.closest('.maplibregl-ctrl-top-right')).not.toBeNull();
		}, APPLIED);
	});
});
