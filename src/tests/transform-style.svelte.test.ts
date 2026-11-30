import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { StyleSpecification, TransformStyleFunction } from 'maplibre-gl';
import StatusStack from './fixtures/StatusStack.svelte';
import {
	WAIT,
	captureUncaughtErrors,
	createMapErrorLog,
	createStateLog,
	deferredStyleUrl,
	failingStyleUrl,
	layerOrder,
	settle,
	styleUrl
} from './fixtures/lifecycle.js';
import type { MapStatus } from '#lib/types.js';

/**
 * Issue #32: `transformStyle` passed through `options` shapes every style the
 * map shows, on every release in the peer range, and works with the library
 * putting its own sources and layers back rather than in place of it.
 *
 * MapLibre takes `transformStyle` as a map option from 6.16 only, and makes a
 * style change wait for the style it replaces to load, which one that failed
 * never does.
 */

const styleA: StyleSpecification = {
	version: 8,
	sources: {},
	layers: [{ id: 'base-a', type: 'background', paint: { 'background-color': '#ffffff' } }]
};

const styleB: StyleSpecification = {
	version: 8,
	sources: {},
	layers: [{ id: 'base-b', type: 'background', paint: { 'background-color': '#000000' } }]
};

const TREE = ['base-a', 'base-b', 'stamp', 'top-level', 'points-circle'];

/**
 * Adds a `stamp` layer to every style it is given, which shows on the map that
 * it ran, and records the base layer of the previous style it was handed.
 */
function createStamp() {
	const previous: Array<string | null> = [];
	const transformStyle: TransformStyleFunction = (before, next) => {
		previous.push(before?.layers.find((layer) => layer.id.startsWith('base-'))?.id ?? null);
		return {
			...next,
			layers: [
				...next.layers,
				{ id: 'stamp', type: 'background', paint: { 'background-opacity': 0 } }
			]
		};
	};
	return { transformStyle, previous };
}

async function mount(mapStyle: StyleSpecification | string) {
	const stamp = createStamp();
	const state = createStateLog();
	const errors = createMapErrorLog();
	const uncaught = captureUncaughtErrors();
	let current = {
		mapStyle,
		withTree: true,
		options: { transformStyle: stamp.transformStyle },
		onstate: state.onstate,
		onerror: errors.onerror
	};
	const screen = await render(StatusStack, current);
	const rerender = async (mapStyle: StyleSpecification | string) => {
		current = { ...current, mapStyle };
		await screen.rerender(current);
		await settle();
	};
	return { rerender, state, errors, uncaught, stamp };
}

function waitForStatus(state: ReturnType<typeof createStateLog>, status: MapStatus) {
	return vi.waitFor(() => expect(state.current.status).toBe(status), WAIT);
}

describe('options.transformStyle (#32)', () => {
	it('shapes the first style, with no previous style', async () => {
		const { state, uncaught, stamp } = await mount(styleA);
		await waitForStatus(state, 'ready');

		expect(layerOrder(state.map, TREE)).toEqual(['base-a', 'stamp', 'top-level', 'points-circle']);
		expect(stamp.previous).toEqual([null]);
		expect(uncaught.messages()).toEqual([]);
	});

	it('shapes the first style when it is a URL', async () => {
		const { state, uncaught, stamp } = await mount(styleUrl(styleA));
		await waitForStatus(state, 'ready');

		expect(layerOrder(state.map, TREE)).toEqual(['base-a', 'stamp', 'top-level', 'points-circle']);
		expect(stamp.previous).toEqual([null]);
		expect(uncaught.messages()).toEqual([]);
	});

	it('shapes a style diffed in, handing it the style it replaces', async () => {
		const { state, rerender, uncaught, stamp } = await mount(styleA);
		await waitForStatus(state, 'ready');

		await rerender(styleB);
		await waitForStatus(state, 'ready');

		expect(layerOrder(state.map, TREE)).toEqual(['base-b', 'stamp', 'top-level', 'points-circle']);
		expect(stamp.previous.at(-1)).toBe('base-a');
		expect(uncaught.messages()).toEqual([]);
	});

	it('shapes a style picked before the first one has loaded', async () => {
		const first = deferredStyleUrl();
		const { state, rerender, errors, uncaught } = await mount(first.url);

		await rerender(styleB);
		first.resolve(styleA);
		await waitForStatus(state, 'ready');

		expect(layerOrder(state.map, TREE)).toEqual(['base-b', 'stamp', 'top-level', 'points-circle']);
		expect(errors.messages()).toEqual([]);
		expect(uncaught.messages()).toEqual([]);
	});

	it('loads a style assigned after the first one failed, and shapes it', async () => {
		const { state, rerender, uncaught, stamp } = await mount(failingStyleUrl('first unavailable'));
		await waitForStatus(state, 'error');

		await rerender(styleB);
		await waitForStatus(state, 'ready');

		expect(state.current.error).toBeNull();
		expect(layerOrder(state.map, TREE)).toEqual(['base-b', 'stamp', 'top-level', 'points-circle']);
		// No style was shown before it, as for a first style.
		expect(stamp.previous.at(-1)).toBeNull();
		expect(uncaught.messages()).toEqual([]);
	});

	it('loads a style URL assigned after the first one failed, and shapes it', async () => {
		const { state, rerender, uncaught } = await mount(failingStyleUrl('first unavailable'));
		await waitForStatus(state, 'error');

		await rerender(styleUrl(styleB));
		await waitForStatus(state, 'ready');

		expect(layerOrder(state.map, TREE)).toEqual(['base-b', 'stamp', 'top-level', 'points-circle']);
		expect(uncaught.messages()).toEqual([]);
	});

	it('loads a style picked while the first one loads, when the first one then fails', async () => {
		const first = deferredStyleUrl();
		const { state, rerender, uncaught } = await mount(first.url);

		await rerender(styleB);
		first.reject(new Error('first unavailable'));
		await waitForStatus(state, 'ready');

		expect(state.current.error).toBeNull();
		expect(layerOrder(state.map, TREE)).toEqual(['base-b', 'stamp', 'top-level', 'points-circle']);
		// The first style's failure never stood for the status of the second.
		expect(state.history.some((entry) => entry.status === 'error')).toBe(false);
		expect(uncaught.messages()).toEqual([]);
	});
});
