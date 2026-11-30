/**
 * Code samples of the Switching styles guide. They live in a module rather than in the
 * page's script because Vite's dependency scan reads every line of a Svelte
 * script that starts with `import` as an import, template literals included,
 * and a sample's import cannot be resolved (#95).
 */

export const switchExample = `<script lang="ts">
  import 'maplibre-gl/dist/maplibre-gl.css';
  import { MapLibre, GeoJSONSource, CircleLayer } from 'maplibrex-svelte';

  const lightStyle = 'https://example.com/light-style.json';
  const darkStyle = 'https://example.com/dark-style.json';

  let mapStyle = $state(lightStyle);
</script>

<button onclick={() => (mapStyle = mapStyle === lightStyle ? darkStyle : lightStyle)}>
  Switch style
</button>

<div style="height: 400px">
  <MapLibre {mapStyle} center={[2.17, 41.38]} zoom={4}>
    <GeoJSONSource id="stops" data="https://example.com/stops.geojson">
      <CircleLayer id="stops-dots" paint={{ 'circle-radius': 6, 'circle-color': '#0f766e' }} />
    </GeoJSONSource>
  </MapLibre>
</div>`;

export const transformExample = `<MapLibre
  {mapStyle}
  options={{
    transformStyle: (previous, next) => ({
      ...next,
      layers: next.layers.filter((layer) => !layer.id.startsWith('poi'))
    })
  }}
/>`;
