/**
 * maplibrex-svelte/deckgl — deck.gl layers on the map, through the
 * `MapLibreOverlay` of `@deck.gl/maplibre`. The app installs deck.gl:
 * `npm install @deck.gl/core @deck.gl/maplibre`, and the packages of the
 * layers it draws, such as `@deck.gl/layers`. The main entry never imports
 * this one, so an app that does not use it downloads nothing of deck.gl.
 */

export { default as DeckOverlay } from './DeckOverlay.svelte';
