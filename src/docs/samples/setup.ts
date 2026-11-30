/**
 * Code samples of the Setup guide. They live in a module rather than in the
 * page's script because Vite's dependency scan reads every line of a Svelte
 * script that starts with `import` as an import, template literals included,
 * and a sample's import cannot be resolved (#95).
 */

export const install = `npm install maplibrex-svelte maplibre-gl`;

export const kitConfig = `// vite.config.ts
import { sveltekit } from '@sveltejs/kit/vite';
import { maplibreWorker } from 'maplibrex-svelte/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [maplibreWorker(), sveltekit()]
});`;

export const kitLayout = `<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import 'maplibre-gl/dist/maplibre-gl.css';
  import { setWorkerUrl } from 'maplibre-gl';
  import { workerUrl } from 'virtual:maplibrex-svelte/worker';

  // Before the first map is created. It runs on the server too, where
  // MapLibre starts no worker.
  setWorkerUrl(workerUrl);

  let { children } = $props();
</script>

{@render children()}`;

export const kitTypes = `// src/app.d.ts, first line
/// <reference types="maplibrex-svelte/vite/client" />`;

export const viteConfig = `// vite.config.ts
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { maplibreWorker } from 'maplibrex-svelte/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [maplibreWorker(), svelte()]
});`;

export const viteMain = `// src/main.ts
import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
import { mount } from 'svelte';
import { workerUrl } from 'virtual:maplibrex-svelte/worker';
import App from './App.svelte';

// Before the first map is created.
setWorkerUrl(workerUrl);

mount(App, { target: document.getElementById('app')! });`;

export const viteTypes = `// src/vite-env.d.ts
/// <reference types="maplibrex-svelte/vite/client" />`;

export const firstMap = `<script lang="ts">
  import { MapLibre, NavigationControl } from 'maplibrex-svelte';
</script>

<div style="height: 400px">
  <MapLibre mapStyle="https://demotiles.maplibre.org/style.json" center={[0, 20]} zoom={1}>
    <NavigationControl />
  </MapLibre>
</div>`;
