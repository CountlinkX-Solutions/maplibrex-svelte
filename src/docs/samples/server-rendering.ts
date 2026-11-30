/**
 * Code samples of the Server rendering guide. They live in a module rather than in the
 * page's script because Vite's dependency scan reads every line of a Svelte
 * script that starts with `import` as an import, template literals included,
 * and a sample's import cannot be resolved (#95).
 */

export const serverHtml = `<!-- <MapLibre mapStyle={style} class="shop-map" style="height: 300px">, on the server -->
<div class="maplibrex-map shop-map svelte-…" style="height: 300px" data-maplibrex="map"></div>`;

export const placeholder = `<script lang="ts">
  import { MapLibre, type MapStatus } from 'maplibrex-svelte';

  let status = $state<MapStatus>('loading');
  let ready = $state(false);
</script>

<div class="map">
  <MapLibre mapStyle="https://example.com/style.json" bind:status bind:ready />

  <!-- In the server's HTML, and until the first style shows or the map fails. -->
  {#if !ready && status !== 'error'}
    <p class="placeholder">Loading the map…</p>
  {/if}
</div>

<style>
  .map {
    position: relative;
    height: 400px;
  }

  .placeholder {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
  }
</style>`;
