import { describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';

/**
 * `<DeckOverlay>` rendered on the server: the entry and deck.gl load in Node,
 * the map renders as it does without the overlay, and no overlay is created,
 * since only a browser can draw one.
 */

const calls = vi.hoisted(() => ({ overlays: 0 }));

vi.mock('@deck.gl/maplibre', async (original) => {
	const actual = await original<typeof import('@deck.gl/maplibre')>();
	return {
		...actual,
		MapLibreOverlay: class extends actual.MapLibreOverlay {
			constructor(...props: ConstructorParameters<typeof actual.MapLibreOverlay>) {
				super(...props);
				calls.overlays += 1;
			}
		}
	};
});

const { default: DeckServerStack } = await import('./fixtures/DeckServerStack.svelte');

describe('<DeckOverlay> rendered on the server', () => {
	it('renders the map around it, and nothing of its own', () => {
		const { body } = render(DeckServerStack);

		expect(body).toContain('data-maplibrex="map"');
		expect(body).toContain('<p data-testid="after">after</p>');
		expect(body).not.toContain('canvas');
	});

	it('creates no overlay', () => {
		render(DeckServerStack);

		expect(calls).toEqual({ overlays: 0 });
	});
});
