import { describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';

/**
 * `<TerraDraw>` rendered on the server: the entry, Terra Draw and its adapter
 * load in Node, the map renders as it does without it, and no Terra Draw or
 * adapter is created, since only a browser can draw.
 */

const calls = vi.hoisted(() => ({ draws: 0, adapters: 0 }));

vi.mock('terra-draw', async (original) => {
	const actual = await original<typeof import('terra-draw')>();
	return {
		...actual,
		TerraDraw: class extends actual.TerraDraw {
			constructor(...options: ConstructorParameters<typeof actual.TerraDraw>) {
				super(...options);
				calls.draws += 1;
			}
		}
	};
});

vi.mock('terra-draw-maplibre-gl-adapter', async (original) => {
	const actual = await original<typeof import('terra-draw-maplibre-gl-adapter')>();
	return {
		...actual,
		TerraDrawMapLibreGLAdapter: class extends actual.TerraDrawMapLibreGLAdapter<unknown> {
			constructor(
				...config: ConstructorParameters<typeof actual.TerraDrawMapLibreGLAdapter<unknown>>
			) {
				super(...config);
				calls.adapters += 1;
			}
		}
	};
});

const { default: TerraDrawServerStack } = await import('./fixtures/TerraDrawServerStack.svelte');

describe('<TerraDraw> rendered on the server', () => {
	it('renders the map around it, and nothing of its own', () => {
		const { body } = render(TerraDrawServerStack);

		expect(body).toContain('data-maplibrex="map"');
		expect(body).toContain('<p data-testid="after">after</p>');
		expect(body).not.toContain('data-maplibrex="layer"');
		expect(body).not.toContain('canvas');
	});

	it('creates no Terra Draw and no adapter', () => {
		render(TerraDrawServerStack);

		expect(calls).toEqual({ draws: 0, adapters: 0 });
	});
});
