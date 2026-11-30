import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { COMPONENT_ENTRIES } from '../tests/fixtures/entries.js';
import { GUIDES } from './guides.js';
import { COMPONENTS } from './registry.js';

/**
 * The registry is written by hand, so these tests check what can be checked
 * without reading component types: the README promises a page with a live
 * demo for every component the package exports, from the main entry or an
 * integration's, and a page names the entry its component comes from.
 */

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

/** Each exported component, with the path of the entry that exports it. */
const exported = COMPONENT_ENTRIES.flatMap(({ path, index }) =>
	[...read(`../lib/${index}`).matchAll(/export \{ default as (\w+) \}/g)].map((match) => ({
		name: match[1],
		path
	}))
);

// Keys of the `DEMOS` map, read as text so the test needs no Svelte compiler.
const demosSource = read('./demos/index.ts');
const demoMap = demosSource.slice(demosSource.indexOf('export const DEMOS'));
const demoKeys = [...demoMap.matchAll(/^\t'?([\w-]+)'?: \w+,?$/gm)].map((match) => match[1]);

describe('component registry', () => {
	it('reads the exports and demo keys, so a silent empty pass is impossible', () => {
		expect(exported.length).toBeGreaterThan(40);
		expect(demoKeys.length).toBeGreaterThan(30);
	});

	it('has exactly one page for every exported component', () => {
		const documented = COMPONENTS.map((component) => component.name);

		expect([...documented].sort()).toEqual(exported.map(({ name }) => name).sort());
	});

	it('names the entry each component comes from, and imports it from there in the usage', () => {
		expect(exported.some(({ path }) => path !== 'maplibrex-svelte')).toBe(true);

		const wrong = COMPONENTS.flatMap((component) => {
			const named = component.entry?.path ?? 'maplibrex-svelte';
			const actual = exported.find(({ name }) => name === component.name)?.path;
			const found: string[] = [];

			if (named !== actual)
				found.push(`${component.name}: names ${named}, exported from ${actual}`);
			// The main entry is the default a reader assumes; another must be shown.
			if (component.entry && !component.usage.includes(`from '${named}'`)) {
				found.push(`${component.name}: the usage does not import from ${named}`);
			}
			return found;
		});

		expect(wrong).toEqual([]);
	});

	it('gives every page a demo that exists', () => {
		const missing = COMPONENTS.filter(
			(component) => component.demo === undefined || !demoKeys.includes(component.demo)
		).map((component) => component.name);

		expect(missing).toEqual([]);
	});

	it('links pages only to guides that exist', () => {
		const slugs = GUIDES.map((guide) => guide.slug);
		const broken = COMPONENTS.flatMap((component) =>
			(component.guides ?? [])
				.filter((slug) => !slugs.includes(slug))
				.map((slug) => `${component.name} -> ${slug}`)
		);

		expect(broken).toEqual([]);
	});

	it('links the Marker and FeatureMarkers pages to the Many markers guide', () => {
		for (const name of ['Marker', 'FeatureMarkers']) {
			const component = COMPONENTS.find((entry) => entry.name === name);
			expect(component?.guides).toContain('many-markers');
		}
	});
});
