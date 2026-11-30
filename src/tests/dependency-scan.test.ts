import { afterAll, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createLogger, optimizeDeps, resolveConfig } from 'vite';
import { maplibreWorker } from '../lib/vite/index.js';
import { INTEGRATIONS } from './fixtures/entries.js';

/**
 * Vite scans the app's sources for dependencies before the first request and
 * bundles them up front. When that scan fails, Vite skips it and bundles each
 * dependency the first time a test imports it, which reloads the browser in
 * the middle of a run and fails the test files that were loading (#95).
 *
 * The scan reads every `import '...'` at the start of a line inside a Svelte
 * `<script>`, template literals included, so a code sample in a page counts as
 * an import; the samples live in `src/docs/samples/` for that reason. This
 * runs the scan over every Svelte file and test file, with the plugins the
 * scan needs to resolve the library's own virtual module, in a cache folder of
 * its own. The libraries of the integrations must be found by the scan alone,
 * so the test configs need no `optimizeDeps.include` list for them.
 */

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const caches: string[] = [];

afterAll(() => {
	for (const cache of caches) rmSync(cache, { recursive: true, force: true });
});

describe('dependency scan', () => {
	it('reads every Svelte file and test file without failing', { timeout: 120_000 }, async () => {
		const cacheDir = mkdtempSync(join(tmpdir(), 'maplibrex-scan-'));
		caches.push(cacheDir);

		const warnings: string[] = [];
		const logger = createLogger('silent');
		logger.warn = (message) => void warnings.push(message);

		const config = await resolveConfig(
			{
				root: ROOT,
				configFile: false,
				cacheDir,
				customLogger: logger,
				logLevel: 'silent',
				plugins: [maplibreWorker(), svelte()],
				optimizeDeps: {
					entries: ['src/**/*.svelte', 'src/**/*.svelte.test.ts'],
					exclude: ['maplibre-gl']
				}
			},
			'serve'
		);

		const metadata = await optimizeDeps(config, true);

		// Found by the scan alone: the config lists nothing to include.
		// `@deck.gl/layers` is what the deck.gl specs and demo draw with.
		expect(Object.keys(metadata.optimized)).toEqual(
			expect.arrayContaining([
				'svelte',
				'@deck.gl/layers',
				...INTEGRATIONS.flatMap(({ peers }) => peers)
			])
		);
		expect(warnings.filter((message) => !message.includes('deprecated'))).toEqual([]);
	});
});
