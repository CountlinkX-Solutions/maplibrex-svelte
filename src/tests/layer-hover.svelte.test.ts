import { describe, expect, it, vi } from 'vitest';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
	AT,
	leaveMap,
	mountInteraction,
	moveMouse,
	tap,
	touchDown,
	type InteractionProps
} from './fixtures/pointer.js';

/**
 * Issue #37: the hover helpers of layer components. `hoverCursor` sets the
 * map's cursor while the pointer is over the layer and puts back what was
 * there after. The pointer hub behind them queries the map once per move for
 * all of them, and not at all for layers that use none of them.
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
