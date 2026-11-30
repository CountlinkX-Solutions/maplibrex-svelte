import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { AJAXError, type StyleSpecification } from 'maplibre-gl';
import DemoFrameStack from './fixtures/DemoFrameStack.svelte';
import {
	WAIT,
	captureConsoleErrors,
	captureUncaughtErrors,
	deferredStyleUrl,
	failingStyleUrl,
	failingTileUrls,
	settle,
	withoutWebGL
} from './fixtures/lifecycle.js';

/**
 * Issue #82: a docs demo whose map is loading says so, one whose map could
 * not load says why, and one whose map loaded but lost part of what it draws
 * to a host that failed names that host, without covering the map. No spec
 * here touches the network: every failure is a protocol handler that throws
 * the error MapLibre's own requests give.
 */

const style: StyleSpecification = {
	version: 8,
	sources: {},
	layers: [{ id: 'base', type: 'background', paint: { 'background-color': '#ffffff' } }]
};

/** What MapLibre's fetch gives for a request that got no answer: status 0. */
function unreachable(url: string): AJAXError {
	return new AJAXError(0, 'Failed to fetch', url, new Blob());
}

async function mountFrame(props: {
	mapStyle: StyleSpecification | string;
	rasterTiles?: string[];
}) {
	const consoleErrors = captureConsoleErrors();
	const uncaught = captureUncaughtErrors();
	const screen = await render(DemoFrameStack, props);
	const find = (selector: string) => screen.container.querySelector<HTMLElement>(selector);

	return {
		consoleErrors,
		uncaught,
		loading: () => find('[data-demo-loading]'),
		failure: () => find('[data-demo-failure]'),
		notice: () => find('[data-demo-notice]'),
		canvas: () => find('canvas.maplibregl-canvas')
	};
}

describe('demo frame (#82)', () => {
	it('says the map is loading until its style has loaded', async () => {
		const pending = deferredStyleUrl();
		const frame = await mountFrame({ mapStyle: pending.url });
		await settle();

		expect(frame.loading()?.textContent).toContain('Loading');
		expect(frame.failure()).toBeNull();

		pending.resolve(style);
		await vi.waitFor(() => expect(frame.loading()).toBeNull(), WAIT);

		expect(frame.failure()).toBeNull();
		expect(frame.notice()).toBeNull();
		expect(frame.uncaught.messages()).toEqual([]);
	});

	it('says the map could not load, naming the host its style failed to come from', async () => {
		const frame = await mountFrame({
			mapStyle: failingStyleUrl(
				new AJAXError(404, 'Not Found', 'https://styles.example.test/style.json', new Blob())
			)
		});

		await vi.waitFor(() => expect(frame.failure()).not.toBeNull(), WAIT);

		expect(frame.failure()?.textContent).toContain('styles.example.test');
		expect(frame.loading()).toBeNull();
		// The failure is said once, not again as a notice under the map.
		expect(frame.notice()).toBeNull();
		expect(frame.uncaught.messages()).toEqual([]);
	});

	it('says the map could not be created, with the reason', async () => {
		withoutWebGL();
		const frame = await mountFrame({ mapStyle: style });

		await vi.waitFor(() => expect(frame.failure()).not.toBeNull(), WAIT);

		expect(frame.failure()?.textContent).toMatch(/WebGL/i);
		expect(frame.loading()).toBeNull();
	});

	it('names a tile host that fails once the style has loaded, and leaves the map in place', async () => {
		const frame = await mountFrame({
			mapStyle: style,
			rasterTiles: failingTileUrls(unreachable('https://tiles.example.test/1/0/0.png'))
		});

		await vi.waitFor(() => expect(frame.notice()).not.toBeNull(), WAIT);

		expect(frame.notice()?.textContent).toContain('tiles.example.test');
		expect(frame.failure()).toBeNull();
		expect(frame.loading()).toBeNull();
		expect(frame.canvas()).not.toBeNull();
		expect(frame.uncaught.messages()).toEqual([]);
	});

	it('names the host inside a protocol URL when the error names none', async () => {
		const frame = await mountFrame({
			mapStyle: style,
			rasterTiles: failingTileUrls(
				new Error('Failed to fetch'),
				'https://archive.example.test/city.pmtiles/'
			)
		});

		await vi.waitFor(() => expect(frame.notice()).not.toBeNull(), WAIT);

		expect(frame.notice()?.textContent).toContain('archive.example.test');
	});

	it('still writes every error to the console, as MapLibre does when nothing listens', async () => {
		const frame = await mountFrame({
			mapStyle: style,
			rasterTiles: failingTileUrls(unreachable('https://tiles.example.test/1/0/0.png'))
		});

		await vi.waitFor(() => expect(frame.notice()).not.toBeNull(), WAIT);

		expect(frame.consoleErrors.messages().join('\n')).toContain('tiles.example.test');
	});
});
