import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { svelteOlderThan } from './fixtures/lifecycle.js';

/**
 * What a map puts in server-rendered HTML, for the SSR guide: its container
 * alone. The map is created in an effect, which the server never runs, and
 * everything nested in `<MapLibre>` renders once the map exists, so sources,
 * layers, controls, markers, feature markers and popups add nothing, not
 * even the hidden elements they keep in the browser.
 *
 * Skipped before Svelte 5.30: on the 5.16 floor, the toolchain this
 * repository tests with, Vite 8 and vite-plugin-svelte 7, turns the server
 * output of a component that binds a child's prop into code that throws
 * "$$render_inner is not defined". Svelte 5.16 compiles it correctly on its
 * own; 5.30, 5.35, 5.40 and 5.59 pass here.
 */

const skip = svelteOlderThan('5.30.0');
// Imported only when it runs, so that a skipped release does not compile it.
const body = skip ? '' : render((await import('./fixtures/ServerStack.svelte')).default).body;

/** The opening tags in the HTML, without Svelte's hydration comments. */
const tags = [...body.matchAll(/<([a-z]+)\b([^>]*)>/g)].map(([, name, attributes]) => ({
	name,
	attributes
}));

describe.skipIf(skip)('a map rendered on the server', () => {
	it('renders its container, with the class and style passed to it', () => {
		const containers = tags.filter(({ attributes }) => attributes.includes('data-maplibrex="map"'));

		expect(containers).toHaveLength(1);
		expect(containers[0].attributes).toMatch(/class="maplibrex-map shop-map( svelte-\w+)?"/);
		expect(containers[0].attributes).toContain('style="height: 300px"');
	});

	it('renders nothing inside the container or for its children', () => {
		const inside = body.slice(body.indexOf('data-maplibrex="map"'), body.indexOf('</div>'));

		expect(inside).not.toMatch(/<[a-z]/);
		expect(tags.map(({ name }) => name)).toEqual(['div', 'div', 'p']);
		expect(body).not.toContain('maplibregl');
		expect(body).not.toContain('data-maplibrex="layer"');
		for (const id of ['fallback', 'marker', 'popup', 'feature-marker']) {
			expect(body).not.toContain(`data-testid="${id}"`);
		}
	});

	it('leaves the ARIA props to the browser, where they go to the canvas', () => {
		expect(body).not.toContain('aria-label');
	});

	it('hands the bindings their starting values', () => {
		expect(body).toContain('<p data-testid="bindings">loading false null</p>');
	});
});
