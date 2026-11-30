import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Map as MapLibreMap } from 'maplibre-gl';
import MarkerCountStack from './fixtures/MarkerCountStack.svelte';
import { WAIT } from './fixtures/lifecycle.js';

/**
 * Issue #103: mounting `<Marker>` components took a time that grew with the
 * square of their number, 5.5 s for 2,000 and seven minutes for 10,000, in
 * Svelte's runtime rather than in MapLibre. From Svelte 5.58.1, a block that
 * re-runs because an effect wrote state it reads copies every write the
 * effects before it made in the same flush, and each marker wrote one.
 *
 * The spec times mounting 250 and 2,000 markers with content on one map and
 * expects the second to take less than 20 times the first: about 8 when the
 * time grows with the number, over 50 when it grows with its square. Each
 * time is the fastest of five, after a warm-up, so a busy machine slows
 * single runs without changing the result, and eight times as many markers
 * leave room for noise on both sides.
 */

const RUNS = 5;
const SMALL = 250;
const LARGE = 2_000;
const BOUND = 20;

/** The time from asking for `count` markers until each has its content in the map. */
async function mountTime(count: number): Promise<number> {
	let map: MapLibreMap | null = null;
	const screen = render(MarkerCountStack, {
		count: 0,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	const container = (map as unknown as MapLibreMap).getContainer();
	const mounted = () => container.querySelectorAll('.maplibregl-marker .count-dot').length;

	const start = performance.now();
	await screen.rerender({ count });
	while (mounted() < count) await new Promise((resolve) => setTimeout(resolve));
	const elapsed = performance.now() - start;

	expect(mounted()).toBe(count);
	screen.unmount();
	return elapsed;
}

async function fastest(count: number): Promise<number> {
	const times: number[] = [];
	for (let run = 0; run < RUNS; run += 1) times.push(await mountTime(count));
	return Math.min(...times);
}

it(
	'mounts markers in a time that grows with their number, not its square (#103)',
	{
		timeout: 300_000
	},
	async () => {
		await mountTime(SMALL);

		const small = await fastest(SMALL);
		const large = await fastest(LARGE);

		expect(
			large / small,
			`${SMALL} markers in ${Math.round(small)} ms, ${LARGE} in ${Math.round(large)} ms`
		).toBeLessThan(BOUND);
	}
);
