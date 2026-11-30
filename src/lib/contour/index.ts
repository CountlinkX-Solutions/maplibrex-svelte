/**
 * maplibrex-svelte/contour — contour lines drawn in the browser from DEM
 * tiles, through the `maplibre-contour` package, which the app installs:
 * `npm install maplibre-contour`. The main entry never imports this one, so
 * an app that does not use it downloads nothing of `maplibre-contour`.
 */

export { default as ContourProtocol } from './ContourProtocol.svelte';
