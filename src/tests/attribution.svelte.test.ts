import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import AttributionStack from './fixtures/AttributionStack.svelte';
import { WAIT, settle } from './fixtures/lifecycle.js';

/**
 * Issue #7: MapLibre writes `customAttribution`, and the `attribution` of
 * every source in the style, into the page as HTML, after its own
 * sanitising, which keeps an allow list but still lets through links to any
 * address and images from any address.
 * `customAttributionText` is for credits the app does not control: it is
 * escaped first, so it is shown as text on every release.
 */

declare global {
	interface Window {
		__attributionRan?: boolean;
	}
}

/** The control's content is written in the update that adds it. */
const WRITTEN = { timeout: 5_000 } as const;

async function mount(props: ComponentProps<typeof AttributionStack> = {}) {
	let map: MapLibreMap | null = null;
	const screen = await render(AttributionStack, {
		...props,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	onTestFinished(() => {
		delete window.__attributionRan;
	});

	return { ...screen, map: map as unknown as MapLibreMap };
}

function inner(map: MapLibreMap): HTMLElement {
	return map.getContainer().querySelector<HTMLElement>('.maplibregl-ctrl-attrib-inner')!;
}

describe('customAttributionText', () => {
	it('shows markup in it as the characters it is made of', async () => {
		const text = `<b>Survey</b> & <img src="x:" onerror="window.__attributionRan = true">`;
		const { map } = await mount({ customAttributionText: text });

		await vi.waitFor(() => expect(inner(map).textContent).toBe(text), WRITTEN);
		expect(inner(map).children).toHaveLength(0);
		await settle();
		expect(window.__attributionRan).toBeUndefined();
	});

	it('takes a list, shown beside customAttribution, which stays HTML', async () => {
		const { map } = await mount({
			customAttribution: '<a href="https://example.com/">Basemap</a>',
			customAttributionText: ['© A <1>', '© B']
		});

		await vi.waitFor(() => {
			expect(inner(map).textContent).toContain('© A <1>');
			expect(inner(map).textContent).toContain('© B');
		}, WRITTEN);
		const links = inner(map).querySelectorAll('a');
		expect(links).toHaveLength(1);
		expect(links[0].getAttribute('href')).toBe('https://example.com/');
		expect(links[0].textContent).toBe('Basemap');
	});

	it('follows a change', async () => {
		const { map, rerender } = await mount({ customAttributionText: '<i>First</i>' });
		await vi.waitFor(() => expect(inner(map).textContent).toBe('<i>First</i>'), WRITTEN);

		await rerender({ customAttributionText: '<i>Second</i>' });

		await vi.waitFor(() => expect(inner(map).textContent).toBe('<i>Second</i>'), WRITTEN);
		expect(inner(map).children).toHaveLength(0);
	});
});

// What the README and the reference say MapLibre does with the HTML.
describe('attribution as MapLibre writes it', () => {
	it('writes customAttribution and a source attribution as HTML, without scripts, handlers or javascript: links', async () => {
		const { map } = await mount({
			customAttribution:
				'<b>Bold</b><script>window.__attributionRan = true</script>' +
				'<img src="https://tiles.invalid/pixel.png" alt="pixel" onerror="window.__attributionRan = true">',
			sourceAttribution:
				'<i>Source</i><a href="javascript:void 0">Script link</a>' +
				'<a href="https://example.com/" onclick="window.__attributionRan = true">Site</a>'
		});

		await vi.waitFor(() => {
			expect(inner(map).textContent).toContain('Bold');
			expect(inner(map).textContent).toContain('Source');
		}, WAIT);
		const content = inner(map);
		expect(content.querySelector('b')).not.toBeNull();
		expect(content.querySelector('i')).not.toBeNull();
		expect(content.querySelector('script')).toBeNull();
		// A remote image is kept: the request it makes reaches whoever serves it.
		const image = content.querySelector('img')!;
		expect(image.getAttribute('src')).toBe('https://tiles.invalid/pixel.png');
		expect(image.hasAttribute('onerror')).toBe(false);
		const [scriptLink, siteLink] = content.querySelectorAll('a');
		expect(scriptLink.hasAttribute('href')).toBe(false);
		expect(siteLink.getAttribute('href')).toBe('https://example.com/');
		expect(siteLink.hasAttribute('onclick')).toBe(false);
		await settle();
		expect(window.__attributionRan).toBeUndefined();
	});

	// 6.10.0 and 6.11.0 kept both: they removed what a block list named, which
	// let markup run script.
	it('keeps only its allow list, without forms or style attributes', async () => {
		const { map } = await mount({
			customAttribution:
				'<span style="color: red">Styled</span><form action="/elsewhere"><input name="q"></form>'
		});

		await vi.waitFor(() => expect(inner(map).textContent).toContain('Styled'), WRITTEN);
		const content = inner(map);
		expect(content.querySelector('span')!.hasAttribute('style')).toBe(false);
		expect(content.querySelector('form')).toBeNull();
	});

	// A form named `body`, and form controls named `childNodes` tied to it,
	// pick what the sanitiser walks where they hide the parsed document's own
	// properties. 6.20 reads those off the DOM prototypes. Before it, this
	// markup ran its script in Firefox 153 (6.11.1 and 6.19.0), which is why
	// the peer floor is 6.20 (#90); this suite runs in Chromium, where a
	// parsed document's named elements do not hide its `body` (#85).
	it('removes markup named after the properties the sanitiser reads', async () => {
		const clobbering = (form: string, credit: string) =>
			`<form id="${form}" name="body"></form>` +
			`<fieldset form="${form}" name="childNodes"><img src="x:" onerror="window.__attributionRan = true"></fieldset>` +
			`<fieldset form="${form}" name="childNodes"></fieldset><b>${credit}</b>`;
		const { map } = await mount({
			customAttribution: clobbering('custom', 'Custom credit'),
			sourceAttribution: clobbering('source', 'Source credit')
		});

		await vi.waitFor(() => {
			expect(inner(map).textContent).toContain('Custom credit');
			expect(inner(map).textContent).toContain('Source credit');
		}, WAIT);
		const content = inner(map);
		expect(content.querySelectorAll('b')).toHaveLength(2);
		expect(content.querySelector('form, fieldset, img')).toBeNull();
		await settle();
		expect(window.__attributionRan).toBeUndefined();
	});
});
