import { describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';

/**
 * `<ContourProtocol>` rendered on the server: its children need the URLs of
 * a DEM source, which exists only in the browser, so it renders nothing,
 * creates no DEM source and registers no scheme.
 */

const calls = vi.hoisted(() => ({ registered: 0, sources: 0 }));

vi.mock('maplibre-gl', async (original) => ({
	...(await original<typeof import('maplibre-gl')>()),
	addProtocol: () => {
		calls.registered += 1;
	}
}));

vi.mock('maplibre-contour', async (original) => {
	const actual = (await original<{ default: typeof import('maplibre-contour').default }>()).default;
	return {
		default: {
			...actual,
			DemSource: class extends actual.DemSource {
				constructor(...options: unknown[]) {
					// Counted before maplibre-contour runs, which throws on the server.
					calls.sources += 1;
					super(...options);
				}
			}
		}
	};
});

const { default: ContourServerStack } = await import('./fixtures/ContourServerStack.svelte');

describe('<ContourProtocol> rendered on the server', () => {
	it('renders none of its children, and what is around it', () => {
		const { body } = render(ContourServerStack);

		expect(body).toContain('data-maplibrex="map"');
		expect(body).toContain('<p data-testid="after">after</p>');
		expect(body).not.toContain('data-testid="nested"');
	});

	it('neither creates a DEM source nor registers a scheme', () => {
		render(ContourServerStack);

		expect(calls).toEqual({ registered: 0, sources: 0 });
	});
});
