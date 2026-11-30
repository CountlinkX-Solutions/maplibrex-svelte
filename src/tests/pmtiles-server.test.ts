import { describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';

/**
 * `<PMTilesProtocol>` rendered on the server: it renders what is nested in
 * it, and touches neither MapLibre's protocol registry nor `pmtiles`, whose
 * protocol only a browser uses.
 */

const calls = vi.hoisted(() => ({ registered: 0, protocols: 0 }));

vi.mock('maplibre-gl', async (original) => ({
	...(await original<typeof import('maplibre-gl')>()),
	addProtocol: () => {
		calls.registered += 1;
	}
}));

vi.mock('pmtiles', async (original) => {
	const actual = await original<typeof import('pmtiles')>();
	return {
		...actual,
		Protocol: class extends actual.Protocol {
			constructor(...options: ConstructorParameters<typeof actual.Protocol>) {
				super(...options);
				calls.protocols += 1;
			}
		}
	};
});

const { default: PMTilesServerStack } = await import('./fixtures/PMTilesServerStack.svelte');

describe('<PMTilesProtocol> rendered on the server', () => {
	it('renders what is nested in it', () => {
		const { body } = render(PMTilesServerStack);

		expect(body).toContain('data-maplibrex="map"');
		expect(body).toContain('<p data-testid="nested">nested</p>');
	});

	it('neither registers the scheme nor creates the protocol', () => {
		render(PMTilesServerStack);

		expect(calls).toEqual({ registered: 0, protocols: 0 });
	});
});
