import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ControlPosition, Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import ControlPositionStack, { type PlacedControl } from './fixtures/ControlPositionStack.svelte';
import { WAIT } from './fixtures/lifecycle.js';

/**
 * Issue #23: every control component defaulted `position` to `'top-right'`,
 * which overrode the corner MapLibre gives a control of its own: bottom-right
 * for attribution, bottom-left for the scale bar and the logo. Left unset,
 * `position` is not passed, so `addControl` asks the control for its
 * `getDefaultPosition()` and falls back to top-right, on 6.10 and 6.19 alike.
 */

const CORNERS: ControlPosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

/** Controls are placed in the update that adds them, so a short wait shows a wrong corner. */
const PLACED = { timeout: 5_000 } as const;

const SELECTORS: Record<PlacedControl, string> = {
	scale: '.maplibregl-ctrl-scale',
	logo: '.maplibregl-ctrl-logo',
	attribution: '.maplibregl-ctrl-attrib',
	navigation: '.maplibregl-ctrl-zoom-in',
	generic: '.corner-control',
	custom: '[data-testid="custom-control"]'
};

/** The corner each control sits in, or `null` for one that is not on the map. */
function corners(map: MapLibreMap): Record<PlacedControl, ControlPosition | null> {
	const container = map.getContainer();
	const entries = Object.entries(SELECTORS).map(([name, selector]) => {
		const element = container.querySelector(selector);
		const corner = CORNERS.find((at) => element?.closest(`.maplibregl-ctrl-${at}`));
		return [name, corner ?? null];
	});
	return Object.fromEntries(entries);
}

async function mount(props: ComponentProps<typeof ControlPositionStack> = {}) {
	let map: MapLibreMap | null = null;
	const screen = await render(ControlPositionStack, {
		...props,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);

	return { ...screen, map: map as unknown as MapLibreMap };
}

const MAPLIBRE_CORNERS: Record<PlacedControl, ControlPosition> = {
	scale: 'bottom-left',
	logo: 'bottom-left',
	attribution: 'bottom-right',
	navigation: 'top-right',
	generic: 'bottom-left',
	custom: 'top-right'
};

describe('control positions', () => {
	it('leaves a control without a position in the corner MapLibre gives it', async () => {
		const { map } = await mount();

		await vi.waitFor(() => expect(corners(map)).toEqual(MAPLIBRE_CORNERS), PLACED);
	});

	it('puts a control where its position says', async () => {
		const everyControl = Object.keys(SELECTORS) as PlacedControl[];
		const { map } = await mount({
			positions: Object.fromEntries(everyControl.map((name) => [name, 'top-left']))
		});

		await vi.waitFor(() => {
			const placed = corners(map);
			for (const name of everyControl) expect(placed[name], name).toBe('top-left');
		}, PLACED);
	});

	it('moves a control when its position changes, and back to its own corner when unset', async () => {
		const { map, rerender } = await mount({
			positions: { scale: 'top-left', attribution: 'top-left', generic: 'top-right' }
		});
		await vi.waitFor(() => {
			expect(corners(map)).toMatchObject({
				scale: 'top-left',
				attribution: 'top-left',
				generic: 'top-right'
			});
		}, PLACED);

		await rerender({ positions: { scale: 'bottom-right' } });
		await vi.waitFor(() => {
			expect(corners(map)).toMatchObject({
				scale: 'bottom-right',
				attribution: 'bottom-right',
				generic: 'bottom-left'
			});
		}, PLACED);

		await rerender({ positions: {} });
		await vi.waitFor(() => expect(corners(map)).toEqual(MAPLIBRE_CORNERS), PLACED);
	});
});
