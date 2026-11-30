/**
 * maplibrex-svelte/pmtiles — PMTiles archives in MapLibre, through the
 * `pmtiles` package, which the app installs: `npm install pmtiles`. The main
 * entry never imports this one, so an app that does not use it downloads
 * nothing of `pmtiles`.
 */

export { default as PMTilesProtocol } from './PMTilesProtocol.svelte';
