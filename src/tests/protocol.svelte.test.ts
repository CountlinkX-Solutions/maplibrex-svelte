import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { AddProtocolAction, Map as MapLibreMap } from 'maplibre-gl';
import ProtocolPairStack from './fixtures/ProtocolPairStack.svelte';
import { createMapErrorLog, WAIT } from './fixtures/lifecycle.js';

/**
 * Two `<Protocol>` components that claim one scheme (#92). MapLibre keeps one
 * handler per scheme for the whole page, so the scheme stays registered while
 * any of them is mounted; a second handler under the same name waits for the
 * first one to go, and is reported once.
 */

const emptyCollection = { type: 'FeatureCollection' as const, features: [] };

/** A handler that serves an empty collection and records each URL it serves. */
function servingHandler(): { handler: AddProtocolAction; seen: string[] } {
	const seen: string[] = [];
	return {
		seen,
		handler: async (request) => {
			seen.push(request.url);
			return { data: emptyCollection };
		}
	};
}

let schemes = 0;
let sources = 0;

/** A scheme no other test uses, so that no registration carries over. */
const freshScheme = () => `maplibrex-pair-${++schemes}`;

/** Adds a GeoJSON source reading a new URL of `scheme`, and returns that URL. */
function addSourceReading(map: MapLibreMap, scheme: string): string {
	sources += 1;
	const url = `${scheme}://features-${sources}`;
	map.addSource(`pair-${sources}`, { type: 'geojson', data: url });
	return url;
}

/** Silences `console.warn` until the test finishes, and records each call's first argument. */
function captureWarnings() {
	const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
	onTestFinished(() => spy.mockRestore());
	return { messages: () => spy.mock.calls.map(([first]) => String(first)) };
}

async function mount(props: {
	scheme: string;
	first?: AddProtocolAction;
	second?: AddProtocolAction;
	inside?: boolean;
}) {
	let map: MapLibreMap | null = null;
	const errors = createMapErrorLog();

	const screen = await render(ProtocolPairStack, {
		...props,
		onerror: errors.onerror,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);

	return { screen, map: map as unknown as MapLibreMap, errors };
}

// Each test that unmounts one of the two mounts two maps, one component in
// each: a rerender of one fixture re-runs the effects of every component in
// it, which would register the scheme again and hide what unmounting did.
describe('two <Protocol> components with one name', () => {
	it('keep the scheme while one of them is mounted, with the same handler', async () => {
		const scheme = freshScheme();
		const { handler, seen } = servingHandler();
		const warnings = captureWarnings();
		const gone = await mount({ scheme, first: handler });
		const kept = await mount({ scheme, first: handler });

		await gone.screen.unmount();
		const url = addSourceReading(kept.map, scheme);

		await vi.waitFor(() => expect(seen).toContain(url), WAIT);
		expect(kept.errors.messages()).toEqual([]);
		expect(warnings.messages()).toEqual([]);

		await kept.screen.unmount();
	});

	it('serve through the handler mounted first, and warn once about the other', async () => {
		const scheme = freshScheme();
		const first = servingHandler();
		const second = servingHandler();
		const warnings = captureWarnings();
		const { screen, map, errors } = await mount({
			scheme,
			first: first.handler,
			second: second.handler
		});

		const url = addSourceReading(map, scheme);

		await vi.waitFor(() => expect(first.seen).toContain(url), WAIT);
		expect(second.seen).toEqual([]);
		expect(warnings.messages()).toHaveLength(1);
		expect(warnings.messages()[0]).toContain(`"${scheme}"`);
		expect(errors.messages()).toEqual([]);

		await screen.unmount();
	});

	it('hand the scheme to the other handler once the first one unmounts', async () => {
		const scheme = freshScheme();
		const first = servingHandler();
		const second = servingHandler();
		captureWarnings();
		const gone = await mount({ scheme, first: first.handler });
		const kept = await mount({ scheme, first: second.handler });

		await gone.screen.unmount();
		const url = addSourceReading(kept.map, scheme);

		await vi.waitFor(() => expect(second.seen).toContain(url), WAIT);
		expect(first.seen).toEqual([]);

		await kept.screen.unmount();
	});

	it("report the other handler through the map's onerror when inside <MapLibre>", async () => {
		const scheme = freshScheme();
		const first = servingHandler();
		const second = servingHandler();
		const warnings = captureWarnings();
		const { screen, errors } = await mount({
			scheme,
			first: first.handler,
			second: second.handler,
			inside: true
		});

		await vi.waitFor(() => expect(errors.messages()).toHaveLength(1), WAIT);
		expect(errors.messages()[0]).toContain(`"${scheme}"`);
		expect(warnings.messages()).toEqual([]);

		await screen.unmount();
	});

	it('remove the scheme once both have unmounted', async () => {
		const scheme = freshScheme();
		const { handler, seen } = servingHandler();
		const { screen, map } = await mount({ scheme, first: handler, second: handler });

		// Both go in this update, so no effect is left to register the scheme again.
		await screen.rerender({ first: undefined, second: undefined });
		const failure = new Promise<unknown>((resolve) => {
			map.once('error', (event) => resolve(event.error));
		});
		addSourceReading(map, scheme);

		await expect(failure).resolves.toBeDefined();
		expect(seen).toEqual([]);

		await screen.unmount();
	});
});
