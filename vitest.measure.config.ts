import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { maplibreWorker } from './src/lib/vite/index.js';

/**
 * Runs the measurement behind the "Many markers" guide, and nothing else:
 * `npm run measure:markers`. It is slow and heavy, ten thousand markers at
 * its largest, so `npm run test` leaves it out; run it alone, with nothing
 * else busy on the machine. Compiled like the `peers` config, without
 * SvelteKit, which nothing measured imports.
 *
 * `MEASURE_COUNTS` and `MEASURE_WAYS`, lists separated by commas, measure
 * some rows alone: `MEASURE_COUNTS=2000,10000 MEASURE_WAYS=markers
 * npm run measure:markers`. Unset, every row is measured.
 */
export default defineConfig({
	optimizeDeps: {
		exclude: ['maplibre-gl']
	},
	plugins: [
		maplibreWorker(),
		svelte({
			dynamicCompileOptions: ({ filename }) =>
				filename.split(/[/\\]/).includes('node_modules') ? undefined : { runes: true }
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: true,
				test: {
					name: 'measure',
					provide: {
						measureCounts: process.env.MEASURE_COUNTS ?? '',
						measureWays: process.env.MEASURE_WAYS ?? ''
					},
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }],
						// The whole 800 x 600 map on screen, so every marker is painted.
						viewport: { width: 1024, height: 768 }
					},
					include: ['src/tests/measure/**/*.measure.ts'],
					setupFiles: ['src/tests/setup.ts']
				}
			}
		]
	}
});
