/**
 * Code samples of the Layer order guide. They live in a module rather than in the
 * page's script because Vite's dependency scan reads every line of a Svelte
 * script that starts with `import` as an import, template literals included,
 * and a sample's import cannot be resolved (#95).
 */

export const orderExample = `<script lang="ts">
  import { MapLibre, GeoJSONSource, FillLayer, LineLayer, CircleLayer } from 'maplibrex-svelte';

  let showRoutes = $state(false);
</script>

<label><input type="checkbox" bind:checked={showRoutes} /> Routes</label>

<div style="height: 400px">
  <MapLibre mapStyle="https://example.com/style.json">
    <GeoJSONSource id="areas" data="https://example.com/areas.geojson">
      <FillLayer id="areas-fill" paint={{ 'fill-color': '#0f766e', 'fill-opacity': 0.4 }} />
    </GeoJSONSource>

    {#if showRoutes}
      <GeoJSONSource id="routes" data="https://example.com/routes.geojson">
        <LineLayer id="routes-line" paint={{ 'line-color': '#b3541e', 'line-width': 3 }} />
      </GeoJSONSource>
    {/if}

    <GeoJSONSource id="stops" data="https://example.com/stops.geojson">
      <CircleLayer id="stops-dots" paint={{ 'circle-radius': 5 }} />
    </GeoJSONSource>
  </MapLibre>
</div>`;

export const beforeIdExample = `<script lang="ts">
  import { MapLibre, GeoJSONSource, FillLayer } from 'maplibrex-svelte';
</script>

<div style="height: 400px">
  <MapLibre mapStyle="https://example.com/style.json">
    <GeoJSONSource id="areas" data="https://example.com/areas.geojson">
      <!-- place-labels: the id of a label layer in your style -->
      <FillLayer id="areas-fill" beforeId="place-labels" paint={{ 'fill-color': '#0f766e' }} />
    </GeoJSONSource>
  </MapLibre>
</div>`;

export const attachedExample = `<script lang="ts">
  import { MapLibre, GeoJSONSource, CircleLayer } from 'maplibrex-svelte';
</script>

<div style="height: 400px">
  <MapLibre mapStyle="https://example.com/style.json">
    <!-- Attached: names its source, and can sit anywhere inside <MapLibre> -->
    <CircleLayer
      id="stops-halo"
      source="stops"
      paint={{ 'circle-radius': 12, 'circle-color': '#0f766e', 'circle-opacity': 0.3 }}
    />

    <GeoJSONSource id="stops" data="https://example.com/stops.geojson">
      <!-- Nested: reads the source it sits in -->
      <CircleLayer id="stops-dots" paint={{ 'circle-radius': 5, 'circle-color': '#0f766e' }} />
    </GeoJSONSource>
  </MapLibre>
</div>`;

export const anchor = `<div hidden aria-hidden="true" data-maplibrex="layer"></div>`;
