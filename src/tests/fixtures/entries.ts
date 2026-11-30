/**
 * The optional entries of the package, one per integration with another
 * library. Each is a subpath export, `maplibrex-svelte/<name>`, built from
 * `src/lib/<name>/index.ts`. The packages in `peers` are optional peer
 * dependencies, installed here as dev dependencies, that only this entry may
 * import: the main entry never reaches them, so an app that imports none of
 * the integrations downloads none of their libraries.
 *
 * A new integration adds one line here. The packaging spec checks the
 * exports, the peers and the import graph of every entry against this list,
 * and the reference checks that each component it exports has a page that
 * names the entry.
 */
export const INTEGRATIONS: ReadonlyArray<{ name: string; peers: readonly string[] }> = [
	{ name: 'pmtiles', peers: ['pmtiles'] },
	{ name: 'contour', peers: ['maplibre-contour'] },
	{ name: 'deckgl', peers: ['@deck.gl/core', '@deck.gl/maplibre'] },
	{ name: 'terra-draw', peers: ['terra-draw', 'terra-draw-maplibre-gl-adapter'] }
];

/** The import path of an entry: `maplibrex-svelte`, or `maplibrex-svelte/<name>`. */
export type EntryPath = 'maplibrex-svelte' | `maplibrex-svelte/${string}`;

/** Every entry that exports components, with its index under `src/lib`. */
export const COMPONENT_ENTRIES: ReadonlyArray<{ path: EntryPath; index: string }> = [
	{ path: 'maplibrex-svelte', index: 'index.ts' },
	...INTEGRATIONS.map(({ name }) => ({
		path: `maplibrex-svelte/${name}` as const,
		index: `${name}/index.ts`
	}))
];
