import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import ServerStack from './fixtures/ServerStack.svelte';

/**
 * What a map puts in server-rendered HTML, for the SSR guide: its container
 * alone. The map is created in an effect, which the server never runs, and
 * everything nested in `<MapLibre>` renders once the map exists, so sources,
 * layers, controls, markers and popups add nothing, not even the hidden
 * elements they keep in the browser.
 */

const { body } = render(ServerStack);

/** The opening tags in the HTML, without Svelte's hydration comments. */
const tags = [...body.matchAll(/<([a-z]+)\b([^>]*)>/g)].map(([, name, attributes]) => ({
	name,
	attributes
}));

describe('a map rendered on the server', () => {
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
		for (const id of ['fallback', 'marker', 'popup']) {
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
