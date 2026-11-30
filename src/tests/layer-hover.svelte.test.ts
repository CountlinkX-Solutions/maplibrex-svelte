import { describe, expect, it, vi } from 'vitest';
import type { Map as MapLibreMap, MapGeoJSONFeature, StyleSpecification } from 'maplibre-gl';
import { createEpochProbe, settle, swapStyle } from './fixtures/lifecycle.js';
import {
	AT,
	leaveMap,
	mountInteraction,
	moveMouse,
	tap,
	touchDown,
	waitForRendered,
	type InteractionProps
} from './fixtures/pointer.js';

/**
 * Issue #37: the hover helpers of layer components. `hoverCursor` sets the
 * map's cursor while the pointer is over the layer and puts back what was
 * there after. `manageHoverState` keeps a `hover` feature state on the
 * feature under the pointer, beside any state the app keeps on it, through
 * style swaps and source recreates. `bind:hovered` holds that feature. The
 * pointer hub behind them queries the map once per move for all of them,
 * and not at all for layers that use none of them.
 */

/** What the app set on the canvas before any hover, which must come back. */
const APP_CURSOR = 'crosshair';

async function mountWithCursor(props: InteractionProps) {
	const mounted = await mountInteraction(props);
	mounted.map.getCanvas().style.cursor = APP_CURSOR;
	return mounted;
}

const cursorOf = (map: MapLibreMap) => map.getCanvas().style.cursor;

describe('hoverCursor (#37)', () => {
	it('sets the cursor while the pointer is over the layer, and puts back what was there', async () => {
		const { map } = await mountWithCursor({ cells: { hoverCursor: 'pointer' } });

		moveMouse(map, AT.cell1);
		expect(cursorOf(map)).toBe('pointer');

		moveMouse(map, AT.cell2);
		expect(cursorOf(map)).toBe('pointer');

		moveMouse(map, AT.nothing);
		expect(cursorOf(map)).toBe(APP_CURSOR);
	});

	it('puts the cursor back when the pointer leaves the map', async () => {
		const { map } = await mountWithCursor({ cells: { hoverCursor: 'pointer' } });

		moveMouse(map, AT.cell1);
		leaveMap(map);

		expect(cursorOf(map)).toBe(APP_CURSOR);
	});

	it('keeps the cursor while the pointer goes over an element inside the map', async () => {
		const { map } = await mountWithCursor({ cells: { hoverCursor: 'pointer' } });
		const inside = document.createElement('div');
		map.getCanvasContainer().append(inside);

		moveMouse(map, AT.cell1);
		map
			.getCanvas()
			.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: inside }));

		expect(cursorOf(map)).toBe('pointer');
		inside.remove();
	});

	it('shows the cursor of the top-most layer under the pointer', async () => {
		const { map } = await mountWithCursor({
			cells: { hoverCursor: 'pointer' },
			overlay: { hoverCursor: 'move' }
		});

		moveMouse(map, AT.both);
		expect(cursorOf(map)).toBe('move');

		moveMouse(map, AT.cell2);
		expect(cursorOf(map)).toBe('pointer');

		moveMouse(map, AT.overlay);
		expect(cursorOf(map)).toBe('move');
	});

	it('falls back to the layer below when the top one unmounts under the pointer', async () => {
		const { map, rerender } = await mountWithCursor({
			cells: { hoverCursor: 'pointer' },
			overlay: { hoverCursor: 'move' }
		});

		moveMouse(map, AT.both);
		expect(cursorOf(map)).toBe('move');

		await rerender({ showOverlay: false });
		expect(cursorOf(map)).toBe('pointer');

		await rerender({ showCells: false });
		expect(cursorOf(map)).toBe(APP_CURSOR);
	});

	it('follows a change of hoverCursor under the pointer', async () => {
		const { map, rerender } = await mountWithCursor({ cells: { hoverCursor: 'pointer' } });

		moveMouse(map, AT.cell1);
		await rerender({ cells: { hoverCursor: 'help' } });
		expect(cursorOf(map)).toBe('help');

		await rerender({ cells: {} });
		expect(cursorOf(map)).toBe(APP_CURSOR);
	});

	it('leaves the cursor alone on a tap', async () => {
		const { map } = await mountWithCursor({ cells: { hoverCursor: 'pointer' } });

		tap(map, AT.cell1);

		expect(cursorOf(map)).toBe(APP_CURSOR);
	});

	it('puts the cursor back when a finger touches the map', async () => {
		const { map } = await mountWithCursor({ cells: { hoverCursor: 'pointer' } });

		moveMouse(map, AT.cell1);
		touchDown(map, AT.nothing);

		expect(cursorOf(map)).toBe(APP_CURSOR);
	});
});

describe('the cost of hover tracking (#37)', () => {
	it('queries the map once per move for every hovered layer and FeatureEvents', async () => {
		const moves = vi.fn();
		const { map } = await mountWithCursor({
			cells: { hoverCursor: 'pointer' },
			overlay: { hoverCursor: 'move' },
			outer: { onmousemove: moves }
		});
		const query = vi.spyOn(map, 'queryRenderedFeatures');

		moveMouse(map, AT.both);
		moveMouse(map, AT.cell1);

		expect(query).toHaveBeenCalledTimes(2);
		expect(moves).toHaveBeenCalledTimes(2);
		expect(cursorOf(map)).toBe('pointer');
	});

	it('makes no query for layers that use none of the hover helpers', async () => {
		const { map } = await mountWithCursor({});
		const query = vi.spyOn(map, 'queryRenderedFeatures');

		moveMouse(map, AT.cell1);
		moveMouse(map, AT.both);

		expect(query).not.toHaveBeenCalled();
		expect(cursorOf(map)).toBe(APP_CURSOR);
	});
});

// Short enough to fail with a diff inside the test timeout.
const SETTLE = { timeout: 5_000 } as const;

const FEATURE_1 = { source: 'cells', id: 1 } as const;
const FEATURE_2 = { source: 'cells', id: 2 } as const;

/** Inside feature 1 of `cells-fill`, and within the outline `cells-line` draws on its west edge. */
const WEST_EDGE = [-39.5, 0] as const;

const stateOf = (map: MapLibreMap, target: { source: string; id: number }) =>
	map.getFeatureState(target);

describe('manageHoverState (#37)', () => {
	it('keeps a hover state on the feature under the pointer, and moves it with the pointer', async () => {
		const { map } = await mountInteraction({ cells: { manageHoverState: true } });

		moveMouse(map, AT.cell1);
		expect([stateOf(map, FEATURE_1), stateOf(map, FEATURE_2)]).toEqual([{ hover: true }, {}]);

		moveMouse(map, AT.cell2);
		expect([stateOf(map, FEATURE_1), stateOf(map, FEATURE_2)]).toEqual([{}, { hover: true }]);

		moveMouse(map, AT.nothing);
		expect([stateOf(map, FEATURE_1), stateOf(map, FEATURE_2)]).toEqual([{}, {}]);
	});

	it('removes it when the pointer leaves the map, and when a finger touches it', async () => {
		const { map } = await mountInteraction({ cells: { manageHoverState: true } });

		moveMouse(map, AT.cell1);
		leaveMap(map);
		expect(stateOf(map, FEATURE_1)).toEqual({});

		moveMouse(map, AT.cell1);
		touchDown(map, AT.cell1);
		expect(stateOf(map, FEATURE_1)).toEqual({});
	});

	it('never sets it on a tap', async () => {
		const { map } = await mountInteraction({ cells: { manageHoverState: true } });

		tap(map, AT.cell1);

		expect(stateOf(map, FEATURE_1)).toEqual({});
	});

	it('leaves the state the app keeps on the same feature', async () => {
		const { map } = await mountInteraction({ cells: { manageHoverState: true }, selected: 1 });

		moveMouse(map, AT.cell1);
		expect(stateOf(map, FEATURE_1)).toEqual({ hover: true, selected: true });

		moveMouse(map, AT.nothing);
		expect(stateOf(map, FEATURE_1)).toEqual({ selected: true });
	});

	it('keeps the hover of one layer when another layer of the same source lets go', async () => {
		const { map } = await mountInteraction({
			cells: { manageHoverState: true },
			cellsLine: { manageHoverState: true }
		});
		await waitForRendered(map, [['cells-line', [...WEST_EDGE]]]);

		moveMouse(map, [...WEST_EDGE]);
		expect(stateOf(map, FEATURE_1)).toEqual({ hover: true });

		// Off the outline, still inside the fill.
		moveMouse(map, AT.cell1);
		expect(stateOf(map, FEATURE_1)).toEqual({ hover: true });

		moveMouse(map, AT.nothing);
		expect(stateOf(map, FEATURE_1)).toEqual({});
	});

	it('puts it back after a style swap', async () => {
		const probe = createEpochProbe();
		const { map, rerender } = await mountInteraction({
			cells: { manageHoverState: true },
			onepoch: probe.onepoch
		});
		const swapped: StyleSpecification = {
			version: 8,
			sources: {},
			layers: [{ id: 'swapped', type: 'background', paint: { 'background-color': '#eee' } }]
		};

		moveMouse(map, AT.cell1);
		await swapStyle(rerender, probe, swapped);

		await vi.waitFor(() => expect(stateOf(map, FEATURE_1)).toEqual({ hover: true }), SETTLE);
	});

	it('puts it back after the source is recreated', async () => {
		const { map, rerender } = await mountInteraction({ cells: { manageHoverState: true } });
		const before = map.getSource('cells');

		moveMouse(map, AT.cell1);
		await rerender({ buffer: 32 });

		await vi.waitFor(() => {
			expect(map.getSource('cells')).not.toBe(before);
			expect(stateOf(map, FEATURE_1)).toEqual({ hover: true });
		}, SETTLE);
	});

	it('removes it when the layer unmounts under the pointer', async () => {
		const { map, rerender } = await mountInteraction({ cells: { manageHoverState: true } });

		moveMouse(map, AT.cell1);
		await rerender({ showCells: false });

		expect(stateOf(map, FEATURE_1)).toEqual({});
	});

	it('removes it when manageHoverState is turned off under the pointer', async () => {
		const { map, rerender } = await mountInteraction({ cells: { manageHoverState: true } });

		moveMouse(map, AT.cell1);
		await rerender({ cells: { manageHoverState: false } });

		expect(stateOf(map, FEATURE_1)).toEqual({});
	});

	it('reports once that a feature without an id gets no hover state', async () => {
		const { map, errors } = await mountInteraction({
			cells: { manageHoverState: true },
			withIds: false
		});

		moveMouse(map, AT.cell1);
		moveMouse(map, AT.cell2);
		moveMouse(map, AT.cell1);

		expect(errors.messages()).toEqual([
			expect.stringMatching(/Layer "cells-fill" .*manageHoverState.* no id.*promoteId/)
		]);
	});
});

/**
 * Records the values `bind:hovered` takes, as feature ids, `null` or
 * `undefined`. The fixture reports from an effect, which sees the value an
 * update ends with, so each step of a test settles before the next.
 */
function hoveredLog() {
	const values: unknown[] = [];
	return {
		onhovered(feature: MapGeoJSONFeature | null | undefined) {
			values.push(feature ? feature.id : feature);
		},
		values
	};
}

async function step(action: () => unknown): Promise<void> {
	await action();
	await settle();
}

describe('bind:hovered (#37)', () => {
	it('holds the feature under the pointer, and null once there is none', async () => {
		const log = hoveredLog();
		const { map } = await mountInteraction({ hoveredStart: null, onhovered: log.onhovered });

		await step(() => moveMouse(map, AT.cell1));
		await step(() => moveMouse(map, AT.cell2));
		await step(() => moveMouse(map, AT.both));
		await step(() => moveMouse(map, AT.nothing));

		expect(log.values).toEqual([null, 1, 2, null]);
	});

	it('is written only when the feature under the pointer changes', async () => {
		const log = hoveredLog();
		const { map } = await mountInteraction({ hoveredStart: null, onhovered: log.onhovered });

		await step(() => moveMouse(map, AT.cell1));
		await step(() => moveMouse(map, [-20, 5]));
		await step(() => moveMouse(map, [-30, -5]));
		await step(() => moveMouse(map, AT.cell1));

		expect(log.values).toEqual([null, 1]);
	});

	it('is written on every move over a feature without an id, which cannot be told apart', async () => {
		const log = hoveredLog();
		const { map } = await mountInteraction({
			hoveredStart: null,
			onhovered: log.onhovered,
			withIds: false
		});

		await step(() => moveMouse(map, AT.cell1));
		await step(() => moveMouse(map, [-20, 5]));

		expect(log.values).toEqual([null, undefined, undefined]);
	});

	it('becomes null when the pointer leaves the map, when a finger touches it, and when the layer unmounts', async () => {
		const log = hoveredLog();
		const { map, rerender } = await mountInteraction({
			hoveredStart: null,
			onhovered: log.onhovered
		});

		await step(() => moveMouse(map, AT.cell1));
		await step(() => leaveMap(map));
		await step(() => moveMouse(map, AT.cell1));
		await step(() => touchDown(map, AT.cell1));
		await step(() => moveMouse(map, AT.cell1));
		await step(() => rerender({ showCells: false }));

		expect(log.values).toEqual([null, 1, null, 1, null, 1, null]);
	});

	it('stays null on a tap', async () => {
		const log = hoveredLog();
		const { map } = await mountInteraction({ hoveredStart: null, onhovered: log.onhovered });

		await step(() => tap(map, AT.cell1));

		expect(log.values).toEqual([null]);
	});

	it('is not followed while bound to undefined, which costs nothing per move', async () => {
		const log = hoveredLog();
		const { map } = await mountInteraction({ onhovered: log.onhovered });
		const query = vi.spyOn(map, 'queryRenderedFeatures');

		await step(() => moveMouse(map, AT.cell1));

		expect(query).not.toHaveBeenCalled();
		expect(log.values).toEqual([undefined]);
	});
});
