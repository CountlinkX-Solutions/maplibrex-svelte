import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { maplibreWorker } from './src/lib/vite/index.js';

/**
 * Runs the suite on whatever `svelte` and `maplibre-gl` the `peers` job in CI
 * installs over the lockfile: the lowest releases the peer ranges allow, or
 * the newest.
 *
 * SvelteKit 3 needs a newer Svelte than the library does and fails to load on
 * the floor, so this config compiles with vite-plugin-svelte alone. Nothing
 * under test imports from SvelteKit. It must not import `vite.config.ts`,
 * which loads SvelteKit. The test projects mirror the ones defined there.
 */
export default defineConfig({
	optimizeDeps: {
		exclude: ['maplibre-gl'],
		// The libraries of the integration entries, bundled up front. Vite's
		// dependency scan fails on a code sample in the guides, so it would
		// find them only when a test imports one, and reload the browser in
		// the middle of the run, which fails the test files loading then.
		include: [
			'pmtiles',
			'maplibre-contour',
			'@deck.gl/core',
			'@deck.gl/maplibre',
			'@deck.gl/layers'
		]
	},
	plugins: [
		// Serves the worker the browser tests load, and on the floor release
		// the shared chunk next to it.
		maplibreWorker(),
		svelte({
			// Same rule as the main config. Older Svelte releases do not accept a
			// function for `runes`, so it is applied per file here.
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
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**'],
					setupFiles: ['src/tests/setup.ts']
				}
			},

			{
				extends: true,
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
