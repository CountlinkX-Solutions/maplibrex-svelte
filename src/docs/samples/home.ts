/**
 * Code samples of the home page. They live in a module rather than in the
 * page's script because Vite's dependency scan reads every line of a Svelte
 * script that starts with `import` as an import, template literals included,
 * and a sample's import cannot be resolved (#95).
 */

export const install = `npm install maplibrex-svelte maplibre-gl`;

export const quickStart = `<script lang="ts">
  import 'maplibre-gl/dist/maplibre-gl.css';
  import { MapLibre, NavigationControl, GeoJSONSource, CircleLayer } from 'maplibrex-svelte';

  let zoom = $state(4);

  const cities: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Barcelona' },
        geometry: { type: 'Point', coordinates: [2.17, 41.38] }
      },
      {
        type: 'Feature',
        properties: { name: 'Madrid' },
        geometry: { type: 'Point', coordinates: [-3.7, 40.42] }
      }
    ]
  };
</script>

<div style="height: 400px">
  <MapLibre
    mapStyle="https://demotiles.maplibre.org/style.json"
    center={[2.17, 41.38]}
    bind:zoom
  >
    <NavigationControl />

    <GeoJSONSource id="cities" data={cities}>
      <CircleLayer id="cities-dots" paint={{ 'circle-radius': 6 }} />
    </GeoJSONSource>
  </MapLibre>
</div>`;

export const workerConfig = `// vite.config.ts
import { sveltekit } from '@sveltejs/kit/vite';
import { maplibreWorker } from 'maplibrex-svelte/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [maplibreWorker(), sveltekit()]
});`;

export const workerLayout = `<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { setWorkerUrl } from 'maplibre-gl';
  import { workerUrl } from 'virtual:maplibrex-svelte/worker';

  // Before the first map is created.
  setWorkerUrl(workerUrl);

  let { children } = $props();
</script>

{@render children()}`;

export const workerTypes = `// src/app.d.ts, first line
/// <reference types="maplibrex-svelte/vite/client" />`;
