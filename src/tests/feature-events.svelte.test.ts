import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ComponentProps } from 'svelte';
import type { LngLatLike, Map as MapLibreMap } from 'maplibre-gl';
import InteractionStack from './fixtures/InteractionStack.svelte';
import { WAIT, createMapErrorLog, settle } from './fixtures/lifecycle.js';
import { clickMouse, layersOf, moveMouse, tap, waitForRendered } from './fixtures/pointer.js';
import type { FeatureEvent } from '#lib/types.js';

/**
 * Issue #33: `<FeatureEvents>` hands a click, and a pointer move, the
 * rendered features under the point, limited to the layers it names, and
 * an empty list when nothing is hit, so "clicked empty map" needs no raw
 * map and no `queryRenderedFeatures`.
 */

// Points of the fixture's geometry: see InteractionStack.svelte.
const ONLY_CELLS: LngLatLike = [-25, 0];
const BOTH: LngLatLike = [10, 0];
const ONLY_OVERLAY: LngLatLike = [30, 0];
const NOTHING: LngLatLike = [70, 0];

type Props = Partial<ComponentProps<typeof InteractionStack>>;

async function mountStack(props: Props) {
	let map: MapLibreMap | null = null;
	const errors = createMapErrorLog();

	let current: Props = {
		...props,
		onerror: errors.onerror,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	};
	const screen = await render(InteractionStack, current);
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	const ready = map as unknown as MapLibreMap;
	await waitForRendered(ready, [
		['cells-fill', ONLY_CELLS],
		['overlay-fill', ONLY_OVERLAY]
	]);
	await settle();

	const rerender = async (next: Props) => {
		current = { ...current, ...next };
		await screen.rerender(current);
		await settle();
	};

	return { rerender, errors, map: ready };
}

/** Records what a handler is called with, as layer ids, feature ids and event type. */
function recorder() {
	const calls: Array<{ type: string; layers: string[]; ids: unknown[] }> = [];
	return {
		handler(payload: FeatureEvent) {
			calls.push({
				type: payload.event.type,
				layers: layersOf(payload.features),
				ids: payload.features.map((feature) => feature.id)
			});
		},
		calls
	};
}

describe('a click with the features under it (#33)', () => {
	it('hands onclick the features under the point, top-most first', async () => {
		const click = recorder();
		const { map } = await mountStack({ outer: { onclick: click.handler } });

		clickMouse(map, BOTH);

		expect(click.calls).toEqual([
			{ type: 'click', layers: ['overlay-fill', 'cells-fill'], ids: [7, 2] }
		]);
	});

	it('limits them to the layers it names', async () => {
		const click = recorder();
		const { map } = await mountStack({ outer: { layers: ['cells-fill'], onclick: click.handler } });

		clickMouse(map, BOTH);

		expect(click.calls).toEqual([{ type: 'click', layers: ['cells-fill'], ids: [2] }]);
	});

	it('is called with an empty list when nothing is hit', async () => {
		const click = recorder();
		const { map } = await mountStack({ outer: { layers: ['cells-fill'], onclick: click.handler } });

		clickMouse(map, NOTHING);
		clickMouse(map, ONLY_OVERLAY);

		expect(click.calls).toEqual([
			{ type: 'click', layers: [], ids: [] },
			{ type: 'click', layers: [], ids: [] }
		]);
	});

	it('leaves out a named layer that is not in the style, without an error', async () => {
		const click = recorder();
		const { map, errors } = await mountStack({
			outer: { layers: ['cells-fill', 'not-a-layer'], onclick: click.handler }
		});

		clickMouse(map, BOTH);
		await settle();

		expect(click.calls).toEqual([{ type: 'click', layers: ['cells-fill'], ids: [2] }]);
		expect(errors.messages()).toEqual([]);
	});

	it('reads the layer it is nested in, by default', async () => {
		const click = recorder();
		const { map } = await mountStack({ nested: { onclick: click.handler } });

		clickMouse(map, BOTH);
		clickMouse(map, ONLY_CELLS);

		expect(click.calls).toEqual([
			{ type: 'click', layers: ['overlay-fill'], ids: [7] },
			{ type: 'click', layers: [], ids: [] }
		]);
	});

	it('follows a change of the layers it names', async () => {
		const click = recorder();
		const { map, rerender } = await mountStack({
			outer: { layers: ['cells-fill'], onclick: click.handler }
		});

		await rerender({ outer: { layers: ['overlay-fill'], onclick: click.handler } });
		clickMouse(map, BOTH);

		expect(click.calls).toEqual([{ type: 'click', layers: ['overlay-fill'], ids: [7] }]);
	});

	it('takes the click of a tap too', async () => {
		const click = recorder();
		const { map } = await mountStack({ outer: { onclick: click.handler } });

		tap(map, ONLY_CELLS);

		expect(click.calls).toEqual([{ type: 'click', layers: ['cells-fill'], ids: [1] }]);
	});
});

describe('a pointer move with the features under it (#33)', () => {
	it('hands onmousemove the features under the pointer on every move', async () => {
		const move = recorder();
		const { map } = await mountStack({ outer: { onmousemove: move.handler } });

		moveMouse(map, ONLY_CELLS);
		moveMouse(map, ONLY_CELLS);
		moveMouse(map, NOTHING);

		expect(move.calls).toEqual([
			{ type: 'mousemove', layers: ['cells-fill'], ids: [1] },
			{ type: 'mousemove', layers: ['cells-fill'], ids: [1] },
			{ type: 'mousemove', layers: [], ids: [] }
		]);
	});

	it('is not called for the mouse events a browser emulates after a tap', async () => {
		const move = recorder();
		const { map } = await mountStack({ outer: { onmousemove: move.handler } });

		tap(map, ONLY_CELLS);
		expect(move.calls).toEqual([]);

		// A mouse moving afterwards is a mouse again.
		moveMouse(map, ONLY_CELLS);
		expect(move.calls).toEqual([{ type: 'mousemove', layers: ['cells-fill'], ids: [1] }]);
	});
});

describe('the cost of listening (#33)', () => {
	it('queries the rendered features once per pointer event, for every listener', async () => {
		const outer = recorder();
		const more = recorder();
		const inner = recorder();
		const { map } = await mountStack({
			outer: { layers: ['cells-fill'], onclick: outer.handler, onmousemove: outer.handler },
			moreEvents: { onclick: more.handler, onmousemove: more.handler },
			nested: { onclick: inner.handler, onmousemove: inner.handler }
		});
		const query = vi.spyOn(map, 'queryRenderedFeatures');

		moveMouse(map, BOTH);
		expect(query).toHaveBeenCalledTimes(1);

		clickMouse(map, BOTH);
		expect(query).toHaveBeenCalledTimes(2);

		expect(outer.calls.map((call) => call.layers)).toEqual([['cells-fill'], ['cells-fill']]);
		expect(more.calls.map((call) => call.layers)).toEqual([
			['overlay-fill', 'cells-fill'],
			['overlay-fill', 'cells-fill']
		]);
		expect(inner.calls.map((call) => call.layers)).toEqual([['overlay-fill'], ['overlay-fill']]);
	});

	it('makes no query for a pointer event that nobody listens for', async () => {
		const click = recorder();
		const { map } = await mountStack({ outer: { onclick: click.handler } });
		const query = vi.spyOn(map, 'queryRenderedFeatures');

		moveMouse(map, BOTH);
		moveMouse(map, NOTHING);

		expect(query).not.toHaveBeenCalled();
	});

	it('stops listening once it unmounts', async () => {
		const click = recorder();
		const { map, rerender } = await mountStack({ outer: { onclick: click.handler } });

		await rerender({ outer: null });
		const query = vi.spyOn(map, 'queryRenderedFeatures');
		clickMouse(map, BOTH);

		expect(click.calls).toEqual([]);
		expect(query).not.toHaveBeenCalled();
	});
});
