/**
 * Code samples of the Many markers guide. They live in a module rather than
 * in the page's script because Vite's dependency scan reads every line of a
 * Svelte script that starts with `import` as an import, template literals
 * included, and a sample's import cannot be resolved (#95).
 */

export const markersExample = `<script lang="ts">
  import { MapLibre, Marker } from 'maplibrex-svelte';

  let { shops } = $props();
</script>

<MapLibre mapStyle="https://example.com/style.json">
  {#each shops as shop (shop.id)}
    <Marker lngLat={shop.at} aria-label={shop.name}>
      {#snippet content()}
        <span class="chip">{shop.name}</span>
      {/snippet}
    </Marker>
  {/each}
</MapLibre>`;

export const featureMarkersExample = `<script lang="ts">
  import { MapLibre, GeoJSONSource, FeatureMarkers } from 'maplibrex-svelte';

  // A FeatureCollection whose features have ids.
  let { shops } = $props();
</script>

<MapLibre mapStyle="https://example.com/style.json">
  <GeoJSONSource id="shops" data={shops} cluster>
    <FeatureMarkers label={(feature) => feature.properties.name}>
      {#snippet marker(feature)}
        <span class="chip">{feature.properties.name}</span>
      {/snippet}
      {#snippet cluster(feature, { count, expand })}
        <button type="button" onclick={expand}>{count}</button>
      {/snippet}
    </FeatureMarkers>
  </GeoJSONSource>
</MapLibre>`;

export const layerExample = `<script lang="ts">
  import {
    MapLibre,
    GeoJSONSource,
    CircleLayer,
    FeatureEvents,
    type FeatureEvent
  } from 'maplibrex-svelte';

  let { shops } = $props();
  let selected = $state<string | null>(null);

  function select({ features }: FeatureEvent) {
    selected = (features[0]?.properties.name as string | undefined) ?? null;
  }
</script>

<MapLibre mapStyle="https://example.com/style.json">
  <GeoJSONSource id="shops" data={shops}>
    <CircleLayer
      id="shops-dots"
      paint={{ 'circle-radius': 5, 'circle-color': '#b91c1c' }}
      hoverCursor="pointer"
    />
  </GeoJSONSource>
  <FeatureEvents layers={['shops-dots']} onclick={select} />
</MapLibre>

<p>{selected ?? 'Click a shop'}</p>`;
