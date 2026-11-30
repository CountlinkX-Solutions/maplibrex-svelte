import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { Map as MapLibreMap } from 'maplibre-gl';
import type { GeoJSONSource, GeoJSONFeature, StyleSpecification } from 'maplibre-gl';
import type { Feature, FeatureCollection, Point } from 'geojson';
import type { ComponentProps } from 'svelte';
import FeatureMarkersStack from './fixtures/FeatureMarkersStack.svelte';
import {
	createEpochProbe,
	createMapErrorLog,
	settle,
	swapStyle,
	WAIT
} from './fixtures/lifecycle.js';

/**
 * Issue #41: `<FeatureMarkers>`, nested in a GeoJSON source, renders a
 * snippet per feature of the source in view as a DOM marker, and clusters
 * through a snippet of their own. The map is 400 x 300 pixels at [0, 0],
 * zoom 3, where a degree is about 17 pixels: the view spans about 23
 * degrees of longitude and 17 of latitude.
 */

type StackProps = Omit<ComponentProps<typeof FeatureMarkersStack>, 'onmapready' | 'onerror'>;

function place(id: number | undefined, lng: number, lat: number, name = `p${id}`): Feature<Point> {
	return {
		type: 'Feature',
		...(id === undefined ? {} : { id }),
		geometry: { type: 'Point', coordinates: [lng, lat] },
		properties: { name }
	};
}

const collection = (...features: Feature<Point>[]): FeatureCollection<Point> => ({
	type: 'FeatureCollection',
	features
});

/** Three places in view and one far outside it. */
const PLACES = collection(place(1, -5, 2), place(2, 0, 0), place(3, 6, -3), place(4, 120, 40));

async function mount(props: StackProps) {
	let map: MapLibreMap | null = null;
	const errors = createMapErrorLog();
	const screen = await render(FeatureMarkersStack, {
		...props,
		onerror: errors.onerror,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	return { screen, map: map as unknown as MapLibreMap, errors };
}

/** The marker elements on the map, MapLibre's, by the value of `attribute` on their content. */
function markers(map: MapLibreMap, attribute = 'data-marker'): Map<string, HTMLElement> {
	const found = new Map<string, HTMLElement>();
	for (const element of map.getContainer().querySelectorAll<HTMLElement>('.maplibregl-marker')) {
		const content = element.querySelector(`[${attribute}]`);
		if (content) found.set(content.getAttribute(attribute) as string, element);
	}
	return found;
}

/** Where MapLibre placed a marker element, read from its transform: the stylesheet is not loaded here. */
function placedAt(element: HTMLElement): { x: number; y: number } {
	const match = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(element.style.transform);
	if (!match) throw new Error(`No position in "${element.style.transform}"`);
	return { x: Number(match[1]), y: Number(match[2]) };
}

const keysOf = (map: MapLibreMap, attribute?: string) => [...markers(map, attribute).keys()].sort();

async function markersAre(map: MapLibreMap, expected: string[], attribute?: string) {
	await vi.waitFor(() => expect(keysOf(map, attribute)).toEqual([...expected].sort()), WAIT);
}

/** Moves the camera at once and waits for the markers to follow. */
async function jump(map: MapLibreMap, center: [number, number], zoom = map.getZoom()) {
	map.jumpTo({ center, zoom });
	await settle();
}

describe('<FeatureMarkers> (#41)', () => {
	it('renders the snippet as a marker for each feature in view, at its point', async () => {
		const { map, errors } = await mount({ data: PLACES, drawn: true });

		await markersAre(map, ['1', '2', '3']);
		const element = markers(map).get('3') as HTMLElement;
		expect(element.textContent).toBe('p3');
		const point = map.project([6, -3]);
		expect(Math.abs(placedAt(element).x - point.x)).toBeLessThanOrEqual(1);
		expect(Math.abs(placedAt(element).y - point.y)).toBeLessThanOrEqual(1);
		expect(errors.messages()).toEqual([]);
	});

	it('draws markers for a source that no layer of the app draws', async () => {
		const { map } = await mount({ data: PLACES });

		await markersAre(map, ['1', '2', '3']);
	});

	it('mounts the markers of features that come into view and unmounts those that leave', async () => {
		const { map } = await mount({ data: PLACES, drawn: true });
		await markersAre(map, ['1', '2', '3']);

		await jump(map, [118, 38]);

		await markersAre(map, ['4']);
	});

	it('keeps the marker element of a feature that stays in view, and moves the marker with its feature', async () => {
		const { screen, map } = await mount({ data: PLACES, drawn: true });
		await markersAre(map, ['1', '2', '3']);
		const before = markers(map).get('2');

		await jump(map, [1, 1]);
		await screen.rerender({
			data: collection(place(1, -5, 2), place(2, 2, 2), place(3, 6, -3), place(4, 120, 40))
		});

		await vi.waitFor(() => {
			const after = markers(map).get('2') as HTMLElement;
			expect(Math.abs(placedAt(after).x - map.project([2, 2]).x)).toBeLessThanOrEqual(1);
		}, WAIT);
		expect(markers(map).get('2') === before).toBe(true);
	});

	it('tells features apart by key when they have no id, and reports features with neither once', async () => {
		const unnamed = collection(place(undefined, -5, 2, 'a'), place(undefined, 0, 0, 'b'));

		const keyed = await mount({
			data: unnamed,
			keyBy: (feature: GeoJSONFeature) => feature.properties.name as string
		});
		await markersAre(keyed.map, ['a', 'b']);
		expect(keyed.errors.messages()).toEqual([]);
		await keyed.screen.unmount();

		const { map, errors } = await mount({ data: unnamed });
		await vi.waitFor(() => expect(errors.messages()).toHaveLength(1), WAIT);
		expect(errors.messages()[0]).toMatch(/without an id.*promoteId.*key/);
		expect(keysOf(map)).toEqual([]);
		await jump(map, [1, 0]);
		expect(errors.messages()).toHaveLength(1);
	});

	it('reads ids from promoteId', async () => {
		const named = collection(
			{ ...place(undefined, -5, 2), properties: { name: 'a', code: 'A' } },
			{ ...place(undefined, 0, 0), properties: { name: 'b', code: 'B' } }
		);
		const { map, errors } = await mount({ data: named, promoteId: 'code' });

		await markersAre(map, ['A', 'B']);
		expect(errors.messages()).toEqual([]);
	});

	it('renders no more than limit markers, those closest to the centre of the map', async () => {
		const { map } = await mount({ data: PLACES, limit: 2 });

		await markersAre(map, ['1', '2']);
	});

	it('only renders the features the filter accepts', async () => {
		const { map } = await mount({ data: PLACES, filter: ['!=', ['get', 'name'], 'p2'] });

		await markersAre(map, ['1', '3']);
	});

	it('keeps its markers, the same elements, through a style swap', async () => {
		const probe = createEpochProbe();
		const { screen, map } = await mount({ data: PLACES, drawn: true, onepoch: probe.onepoch });
		await markersAre(map, ['1', '2', '3']);
		const before = markers(map);

		const swapped: StyleSpecification = {
			version: 8,
			sources: {},
			layers: [{ id: 'paper', type: 'background', paint: { 'background-color': '#eee' } }]
		};
		const seen = new Set<number>();
		const observer = new MutationObserver(() => seen.add(markers(map).size));
		observer.observe(map.getContainer(), { childList: true, subtree: true });
		await swapStyle(screen.rerender, probe, swapped);
		await settle();
		observer.disconnect();

		expect(keysOf(map)).toEqual(['1', '2', '3']);
		for (const [key, element] of markers(map)) expect(element === before.get(key)).toBe(true);
		expect([...seen].every((size) => size === 3)).toBe(true);
	});

	describe('clusters', () => {
		const CROWD = collection(
			place(1, -0.2, 0.1),
			place(2, 0.1, -0.1),
			place(3, 0.2, 0.2),
			place(4, 8, 5)
		);

		it('renders clusters through the cluster snippet with their count, and lone points through marker', async () => {
			const { map } = await mount({ data: CROWD, cluster: true });

			await markersAre(map, ['3'], 'data-cluster');
			await markersAre(map, ['4']);
		});

		it('leaves clusters out without a cluster snippet, and points without a marker snippet', async () => {
			const points = await mount({ data: CROWD, cluster: true, clusterSnippet: false });
			await markersAre(points.map, ['4']);
			expect(keysOf(points.map, 'data-cluster')).toEqual([]);
			await points.screen.unmount();

			const groups = await mount({ data: CROWD, cluster: true, markerSnippet: false });
			await markersAre(groups.map, ['3'], 'data-cluster');
			expect(keysOf(groups.map)).toEqual([]);
		});

		it('expands a cluster: the camera goes to it, at the zoom at which it splits', async () => {
			const { map } = await mount({ data: CROWD, cluster: true });
			await markersAre(map, ['3'], 'data-cluster');
			const [clusterFeature] = map
				.querySourceFeatures('places')
				.filter((feature) => feature.properties.cluster === true);
			const source = map.getSource('places') as GeoJSONSource;
			const expected = await source.getClusterExpansionZoom(clusterFeature.properties.cluster_id);
			const [lng, lat] = (clusterFeature.geometry as Point).coordinates;

			const button = markers(map, 'data-cluster').get('3')?.querySelector('button') as HTMLElement;
			button.click();

			await vi.waitFor(() => {
				expect(map.getZoom()).toBeCloseTo(expected, 5);
				expect(map.getCenter().lng).toBeCloseTo(lng, 5);
				expect(map.getCenter().lat).toBeCloseTo(lat, 5);
			}, WAIT);
		});
	});

	describe('accessibility', () => {
		it('names each marker with label, and with tabindex Enter and Space call onclick with the feature', async () => {
			const clicks: Array<{ id: unknown; cluster: unknown }> = [];
			const { map } = await mount({
				data: PLACES,
				label: (feature: GeoJSONFeature) => `Place ${feature.properties.name}`,
				tabindex: 0,
				onclick: ({ feature, cluster }) => clicks.push({ id: feature.id, cluster })
			});
			await markersAre(map, ['1', '2', '3']);
			const element = markers(map).get('2') as HTMLElement;

			expect(element.getAttribute('aria-label')).toBe('Place p2');
			expect(element.tabIndex).toBe(0);
			element.focus();
			element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
			element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));

			expect(clicks).toEqual([
				{ id: 2, cluster: null },
				{ id: 2, cluster: null }
			]);
		});
	});
});

/**
 * Why `<FeatureMarkers>` adds a layer of its own: `querySourceFeatures`
 * reads loaded tiles, and MapLibre loads the tiles of a source only while a
 * layer that is shown draws it. A hidden layer does not count; a shown one
 * whose filter takes no feature does, and draws nothing. Pinned on the
 * maplibre-gl the suite runs with, the lockfile's and the floor's.
 */
describe('what querySourceFeatures needs from MapLibre (#41)', () => {
	it('finds nothing in a source no shown layer draws, and finds its features with a layer that takes none', async () => {
		const container = document.createElement('div');
		container.style.cssText = 'width: 200px; height: 200px';
		document.body.appendChild(container);
		const style: StyleSpecification = {
			version: 8,
			sources: { pts: { type: 'geojson', data: PLACES } },
			layers: []
		};
		const map = new MapLibreMap({ container, style, center: [0, 0], zoom: 3 });
		const idle = async () => {
			map.triggerRepaint();
			await map.once('idle');
		};
		await map.once('load');

		await idle();
		expect(map.querySourceFeatures('pts')).toEqual([]);

		map.addLayer({ id: 'hidden', type: 'circle', source: 'pts', layout: { visibility: 'none' } });
		await idle();
		expect(map.querySourceFeatures('pts')).toEqual([]);

		map.addLayer({ id: 'none', type: 'circle', source: 'pts', filter: ['boolean', false] });
		await vi.waitFor(() => expect(map.querySourceFeatures('pts').length).toBeGreaterThan(0), WAIT);
		expect(map.queryRenderedFeatures({ layers: ['none'] })).toEqual([]);

		map.remove();
		container.remove();
	});
});

describe('<FeatureMarkers> unmounted (#41)', () => {
	it('removes every marker it rendered', async () => {
		const { screen, map } = await mount({ data: PLACES, drawn: true });
		await markersAre(map, ['1', '2', '3']);

		await screen.rerender({ show: false });
		await settle();

		expect(map.getContainer().querySelectorAll('.maplibregl-marker')).toHaveLength(0);
		expect(map.getLayer('places-dots')).toBeDefined();
	});
});
