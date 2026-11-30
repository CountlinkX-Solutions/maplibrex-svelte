import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { Map as MapLibreMap } from 'maplibre-gl';
import {
	removeLayerIfPresent,
	removeLayersUsingSource,
	removeSourceIfPresent
} from '#lib/internal/style-ops.js';
import ManyLayersStack from './fixtures/ManyLayersStack.svelte';
import { WAIT, createMapErrorLog, deferredStyleUrl, settle } from './fixtures/lifecycle.js';

/**
 * Issue #56: taking layers and sources out of the style does not serialise
 * the whole style, which `getStyle()` does, once per removal.
 */

const COUNT = 40;
const LAYERS = Array.from({ length: COUNT }, (_, index) => `circle-${index}`);

async function mountMany() {
	let map: MapLibreMap | null = null;
	const errors = createMapErrorLog();
	const props = {
		count: COUNT,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		},
		onerror: errors.onerror
	};

	const screen = await render(ManyLayersStack, props);
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	await settle();
	const instance = map as unknown as MapLibreMap;
	expect(instance.getLayersOrder()).toEqual(['bottom', ...LAYERS, 'top']);

	const rerender = async (next: { showSource?: boolean; showLayers?: boolean }) => {
		await screen.rerender({ ...props, ...next });
		await settle();
	};

	return { map: instance, rerender, errors };
}

describe('removing layers and sources (#56)', () => {
	it('takes many layers out of the style without serialising it', async () => {
		const { map, rerender, errors } = await mountMany();
		const getStyle = vi.spyOn(map, 'getStyle');

		await rerender({ showLayers: false });

		expect(getStyle).not.toHaveBeenCalled();
		expect(map.getLayersOrder()).toEqual(['bottom', 'top']);
		expect(map.getSource('s')).toBeDefined();
		expect(errors.messages()).toEqual([]);
	});

	it('takes a source out with its layers and a layer added by hand, without serialising the style', async () => {
		const { map, rerender, errors } = await mountMany();
		map.addLayer({ id: 'by-hand', type: 'circle', source: 's' });
		const getStyle = vi.spyOn(map, 'getStyle');

		await rerender({ showSource: false });

		expect(getStyle).not.toHaveBeenCalled();
		expect(map.getLayersOrder()).toEqual(['bottom', 'top']);
		expect(map.getSource('s')).toBeUndefined();
		expect(errors.messages()).toEqual([]);
	});

	// What finding a layer or source as the liveness check relies on: a style
	// that has not loaded, and a removed map, hold none.
	it('leaves a style that has not loaded, and a removed map, alone', async () => {
		const container = document.createElement('div');
		container.style.cssText = 'width: 200px; height: 200px';
		document.body.append(container);
		onTestFinished(() => container.remove());

		const map = new MapLibreMap({
			container,
			style: {
				version: 8,
				sources: { s: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
				layers: [{ id: 'l', type: 'circle', source: 's' }]
			}
		});
		await new Promise<void>((resolve) => map.once('load', () => resolve()));

		const removeAll = () => [
			removeLayersUsingSource(map, 's'),
			removeLayerIfPresent(map, 'l'),
			removeSourceIfPresent(map, 's')
		];

		map.setStyle(deferredStyleUrl().url, { diff: false });
		expect(map.isStyleLoaded()).toBe(false);
		expect(removeAll).not.toThrow();
		expect(removeAll()[0]).toEqual([]);

		map.remove();
		expect(removeAll).not.toThrow();
		expect(removeAll()[0]).toEqual([]);
	});
});
