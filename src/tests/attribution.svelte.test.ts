import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { getVersion, type Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import AttributionStack from './fixtures/AttributionStack.svelte';
import { WAIT, settle } from './fixtures/lifecycle.js';

/**
 * Issue #7: MapLibre writes `customAttribution`, and the `attribution` of
 * every source in the style, into the page as HTML, after its own
 * sanitising, which on the 6.10 floor still lets dangerous markup through.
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

/** maplibre-gl 6.11.1 sanitises attribution with an allow list. */
function sanitisesWithAllowList(): boolean {
	const [major, minor, patch] = getVersion().split(/[.-]/).map(Number);
	if (major !== 6) return major > 6;
	return minor > 11 || (minor === 11 && patch >= 1);
}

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

	it('keeps only its allow list from maplibre-gl 6.11.1, and forms and style attributes before', async () => {
		const { map } = await mount({
			customAttribution:
				'<span style="color: red">Styled</span><form action="/elsewhere"><input name="q"></form>'
		});

		await vi.waitFor(() => expect(inner(map).textContent).toContain('Styled'), WRITTEN);
		const content = inner(map);
		const allowList = sanitisesWithAllowList();
		expect(content.querySelector('span')!.hasAttribute('style')).toBe(!allowList);
		expect(content.querySelector('form') === null).toBe(allowList);
	});
});
