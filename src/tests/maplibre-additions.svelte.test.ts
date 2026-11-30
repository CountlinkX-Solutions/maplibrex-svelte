import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import {
	getVersion,
	type GeolocateControl as MapLibreGeolocateControl,
	type Map as MapLibreMap,
	type StyleSpecification
} from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import AdditionsStack from './fixtures/AdditionsStack.svelte';
import type CircleLayer from '#lib/components/layers/CircleLayer.svelte';
import type FillExtrusionLayer from '#lib/components/layers/FillExtrusionLayer.svelte';
import type FillLayer from '#lib/components/layers/FillLayer.svelte';
import type GeolocateControl from '#lib/components/controls/GeolocateControl.svelte';
import type LineLayer from '#lib/components/layers/LineLayer.svelte';
import type RasterLayer from '#lib/components/layers/RasterLayer.svelte';
import type SymbolLayer from '#lib/components/layers/SymbolLayer.svelte';
import {
	WAIT,
	captureUncaughtErrors,
	createMapErrorLog,
	pngUrl,
	settle
} from './fixtures/lifecycle.js';
import { maplibreAtLeast } from '#lib/internal/fit.js';

/**
 * Issues #32 and #85: what MapLibre added between 6.6 and 6.20 that reaches
 * an app through the components as they are, pinned so that it stays that way.
 *
 * The typed layer and control props are MapLibre's own types, so the
 * declarations below are checked by `npm run check` against the installed
 * maplibre-gl; the specs check that the values reach the map at runtime on
 * the releases that know them.
 */

type Paint<T extends { paint?: unknown }> = NonNullable<T['paint']>;
type Layout<T extends { layout?: unknown }> = NonNullable<T['layout']>;

// 6.18: `*-layer-blend`. 6.19: `oklab()` and `oklch()` colours, which the
// types take as any colour string.
const linePaint = {
	'line-layer-blend': 'multiply',
	'line-color': 'oklch(0.7 0.15 200)'
} satisfies Paint<ComponentProps<typeof LineLayer>>;
const fillPaint = {
	'fill-layer-blend': 'screen',
	'fill-color': 'oklab(0.6 0.1 -0.1)'
} satisfies Paint<ComponentProps<typeof FillLayer>>;
const rasterPaint = {
	'raster-layer-blend': 'overlay'
} satisfies Paint<ComponentProps<typeof RasterLayer>>;
const circlePaint = {
	'circle-color': ['interpolate-oklch', ['linear'], ['zoom'], 0, '#ff0000', 10, '#0000ff']
} satisfies Paint<ComponentProps<typeof CircleLayer>>;
// 6.20: the rest of the W3C blend modes for `*-layer-blend`, and
// `fill-extrusion-opacity` from a feature. The types took a data expression
// for it before any maplibre-gl release did.
const blends620 = {
	line: { 'line-layer-blend': 'difference' },
	fill: { 'fill-layer-blend': 'color-dodge' },
	raster: { 'raster-layer-blend': 'saturation' }
} satisfies {
	line: Paint<ComponentProps<typeof LineLayer>>;
	fill: Paint<ComponentProps<typeof FillLayer>>;
	raster: Paint<ComponentProps<typeof RasterLayer>>;
};
const extrusionPaint = {
	'fill-extrusion-opacity': ['get', 'opacity']
} satisfies Paint<ComponentProps<typeof FillExtrusionLayer>>;
// 6.6: `symbol-height-offset` and `symbol-height-anchor`.
const symbolLayout = {
	'symbol-height-offset': 100,
	'symbol-height-anchor': 'absolute'
} satisfies Layout<ComponentProps<typeof SymbolLayer>>;
// 6.12: `zoomToUserAccuracy`.
const geolocate = {
	trackUserLocation: true,
	zoomToUserAccuracy: false
} satisfies Partial<ComponentProps<typeof GeolocateControl>>;

// The checks above are real: a value outside MapLibre's types is refused.
// @ts-expect-error not a blend mode
const notABlend: Paint<ComponentProps<typeof LineLayer>> = { 'line-layer-blend': 'not-a-mode' };
// @ts-expect-error not an anchor
const notAnAnchor: Layout<ComponentProps<typeof SymbolLayer>> = { 'symbol-height-anchor': 'sky' };
void notABlend;
void notAnAnchor;

type StackProps = ComponentProps<typeof AdditionsStack>;

async function mount(props: Partial<StackProps>) {
	let map: MapLibreMap | null = null;
	let control: MapLibreGeolocateControl | null = null;
	const errors = createMapErrorLog();
	const uncaught = captureUncaughtErrors();

	let current: StackProps = {
		...props,
		onerror: errors.onerror,
		onmapready: (instance) => (map = instance),
		oncontrol: (instance) => (control = instance)
	};
	const screen = await render(AdditionsStack, current);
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
		get control() {
			return control;
		}
	};
}

const at = (minor: number) => maplibreAtLeast(getVersion(), 6, minor);

describe('MapLibre 6.6 to 6.20 through the existing components (#32, #85)', () => {
	it.runIf(at(18))('passes the layer blend modes of 6.18 to the map', async () => {
		const { map, errors, uncaught } = await mount({
			line: { paint: { 'line-layer-blend': linePaint['line-layer-blend'] } },
			fill: { paint: { 'fill-layer-blend': fillPaint['fill-layer-blend'] } },
			raster: { paint: rasterPaint },
			pictureUrl: pngUrl()
		});
		await vi.waitFor(() => expect(map.getLayer('picture-raster')).toBeDefined(), WAIT);

		expect(map.getPaintProperty('shapes-line', 'line-layer-blend')).toBe('multiply');
		expect(map.getPaintProperty('shapes-fill', 'fill-layer-blend')).toBe('screen');
		expect(map.getPaintProperty('picture-raster', 'raster-layer-blend')).toBe('overlay');
		expect(errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	it.runIf(at(19))('passes oklab() and oklch() colours of 6.19 to the map', async () => {
		const { map, errors, uncaught } = await mount({
			line: { paint: { 'line-color': linePaint['line-color'] } },
			fill: { paint: { 'fill-color': fillPaint['fill-color'] } },
			circle: { paint: circlePaint }
		});

		expect(map.getPaintProperty('shapes-line', 'line-color')).toBe('oklch(0.7 0.15 200)');
		expect(map.getPaintProperty('shapes-fill', 'fill-color')).toBe('oklab(0.6 0.1 -0.1)');
		expect(map.getPaintProperty('shapes-circle', 'circle-color')).toEqual(
			circlePaint['circle-color']
		);
		expect(errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	it.runIf(at(20))('passes the layer blend modes added in 6.20 to the map', async () => {
		const { map, errors, uncaught } = await mount({
			line: { paint: blends620.line },
			fill: { paint: blends620.fill },
			raster: { paint: blends620.raster },
			pictureUrl: pngUrl()
		});
		await vi.waitFor(() => expect(map.getLayer('picture-raster')).toBeDefined(), WAIT);

		expect(map.getPaintProperty('shapes-line', 'line-layer-blend')).toBe('difference');
		expect(map.getPaintProperty('shapes-fill', 'fill-layer-blend')).toBe('color-dodge');
		expect(map.getPaintProperty('picture-raster', 'raster-layer-blend')).toBe('saturation');
		expect(errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	it.runIf(at(20))('passes a fill-extrusion-opacity read from the feature to the map', async () => {
		const { map, errors, uncaught } = await mount({ extrusion: { paint: extrusionPaint } });

		expect(map.getLayer('shapes-extrusion')).toBeDefined();
		expect(map.getPaintProperty('shapes-extrusion', 'fill-extrusion-opacity')).toEqual([
			'get',
			'opacity'
		]);
		expect(errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	// The style-spec types come from a package of their own, which npm may
	// resolve to a newer release than the maplibre-gl that draws the map.
	it.skipIf(at(20))('leaves to MapLibre a value its release does not take', async () => {
		const { map, errors, uncaught } = await mount({
			line: { paint: blends620.line },
			extrusion: { paint: extrusionPaint }
		});

		expect(errors.messages()).toEqual(
			expect.arrayContaining([
				expect.stringContaining('line-layer-blend'),
				expect.stringContaining('fill-extrusion-opacity')
			])
		);
		expect(map.getLayer('shapes-line')).toBeUndefined();
		expect(map.getLayer('shapes-extrusion')).toBeUndefined();
		expect(uncaught.messages()).toEqual([]);
	});

	it.skipIf(at(18))('leaves to MapLibre a property its release does not know', async () => {
		const { map, errors, uncaught } = await mount({
			line: { paint: { 'line-layer-blend': linePaint['line-layer-blend'] } }
		});

		expect(errors.messages()).toEqual([expect.stringContaining('line-layer-blend')]);
		expect(map.getLayer('shapes-line')).toBeUndefined();
		expect(uncaught.messages()).toEqual([]);
	});

	it('passes symbol-height-offset and symbol-height-anchor to the map', async () => {
		const { map, errors, uncaught } = await mount({ symbol: { layout: symbolLayout } });

		expect(map.getLayoutProperty('shapes-symbol', 'symbol-height-offset')).toBe(100);
		expect(map.getLayoutProperty('shapes-symbol', 'symbol-height-anchor')).toBe('absolute');
		expect(errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	it('passes zoomToUserAccuracy to the GeolocateControl it builds', async () => {
		const stack = await mount({ geolocate });
		await vi.waitFor(() => expect(stack.control).not.toBeNull(), WAIT);

		expect(stack.control?.options).toMatchObject({
			trackUserLocation: true,
			zoomToUserAccuracy: false
		});
	});

	it('sets global state before a layer that reads it is first drawn', async () => {
		const seen: unknown[] = [];
		const { map } = await mount({
			globalState: { show: true },
			circle: { filter: ['==', ['global-state', 'show'], true] },
			onrender: ({ target }) => {
				if (target.getLayer('shapes-circle')) seen.push(target.getGlobalState().show);
			}
		});
		await vi.waitFor(() => expect(seen.length).toBeGreaterThan(0), WAIT);

		expect(map.getGlobalState().show).toBe(true);
		expect(new Set(seen)).toEqual(new Set([true]));
	});

	it('draws a layer of the style itself with the style default until the map has loaded', async () => {
		const seen: unknown[] = [];
		const mapStyle: StyleSpecification = {
			version: 8,
			state: { show: { default: false } },
			sources: {},
			layers: [
				{
					id: 'basemap-background',
					type: 'background',
					paint: { 'background-opacity': ['case', ['global-state', 'show'], 1, 0] }
				}
			]
		};
		const { map } = await mount({
			mapStyle,
			globalState: { show: true },
			onrender: ({ target }) => seen.push(target.getGlobalState().show)
		});

		expect(seen[0]).toBe(false);
		expect(map.getGlobalState().show).toBe(true);
	});

	it.runIf(at(14))(
		'draws a layer of the style with options.globalState from the first frame',
		async () => {
			const seen: unknown[] = [];
			const mapStyle: StyleSpecification = {
				version: 8,
				state: { show: { default: false } },
				sources: {},
				layers: []
			};
			await mount({
				mapStyle,
				options: { globalState: { show: true } },
				onrender: ({ target }) => seen.push(target.getGlobalState().show)
			});

			expect(seen.length).toBeGreaterThan(0);
			expect(new Set(seen)).toEqual(new Set([true]));
		}
	);

	it.runIf(at(14))(
		'goes back to the globalState map option, not the style default, when <GlobalState> unmounts',
		async () => {
			const mapStyle: StyleSpecification = {
				version: 8,
				state: { radius: { default: 1 } },
				sources: {},
				layers: []
			};
			const { map, rerender } = await mount({
				mapStyle,
				options: { globalState: { radius: 3 } },
				globalState: { radius: 12 }
			});
			expect(map.getGlobalState().radius).toBe(12);

			await rerender({ globalState: undefined });

			expect(map.getGlobalState().radius).toBe(3);
		}
	);
});
