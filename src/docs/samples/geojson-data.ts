/**
 * Code samples of the GeoJSON data guide. They live in a module rather than in the
 * page's script because Vite's dependency scan reads every line of a Svelte
 * script that starts with `import` as an import, template literals included,
 * and a sample's import cannot be resolved (#95).
 */

export const replaceExample = `<script lang="ts">
  import { MapLibre, GeoJSONSource, CircleLayer } from 'maplibrex-svelte';
  import type { Feature, FeatureCollection, Point } from 'geojson';

  let stops = $state.raw<FeatureCollection<Point>>({ type: 'FeatureCollection', features: [] });

  function add(stop: Feature<Point>) {
    stops = { ...stops, features: [...stops.features, stop] };
  }
</script>

<MapLibre mapStyle="https://example.com/style.json">
  <GeoJSONSource id="stops" data={stops}>
    <CircleLayer id="stops-dots" paint={{ 'circle-radius': 5 }} />
  </GeoJSONSource>
</MapLibre>`;

export const diffExample = `<script lang="ts">
  import type { GeoJSONSource as MapLibreGeoJSONSource } from 'maplibre-gl';
  import { MapLibre, GeoJSONSource, CircleLayer, updateGeoJSON } from 'maplibrex-svelte';
  import type { FeatureCollection, Point } from 'geojson';

  // Every feature has an id, which updateData finds features by.
  let vehicles = $state.raw<FeatureCollection<Point>>(initialVehicles);
  let source = $state<MapLibreGeoJSONSource | null>(null);

  async function moved(id: number, coordinates: [number, number]) {
    const newGeometry: Point = { type: 'Point', coordinates };

    // Sent to the map as a diff, instead of the whole collection, then
    // applied to vehicles in place, so it is still there when the library
    // sends the data again. Resolves to false, with vehicles as it was,
    // when MapLibre refuses the diff.
    await updateGeoJSON(source, vehicles, { update: [{ id, newGeometry }] });
  }
</script>

<MapLibre mapStyle="https://example.com/style.json">
  <GeoJSONSource id="vehicles" data={vehicles} bind:source>
    <CircleLayer id="vehicles-dots" paint={{ 'circle-radius': 4 }} />
  </GeoJSONSource>
</MapLibre>`;

export const clusterExample = `<script lang="ts">
  import type { GeoJSONSource as MapLibreGeoJSONSource } from 'maplibre-gl';
  import type { Point } from 'geojson';
  import {
    MapLibre,
    GeoJSONSource,
    CircleLayer,
    FeatureEvents,
    type FeatureEvent,
    type LngLatLike
  } from 'maplibrex-svelte';

  let center = $state<LngLatLike>([5, 45]);
  let zoom = $state(3);
  let source = $state<MapLibreGeoJSONSource | null>(null);

  async function expand({ features }: FeatureEvent) {
    const cluster = features[0];
    if (!cluster || !source) return;

    const next = await source.getClusterExpansionZoom(cluster.properties.cluster_id);
    center = (cluster.geometry as Point).coordinates as [number, number];
    zoom = next;
  }
</script>

<MapLibre mapStyle="https://example.com/style.json" bind:center bind:zoom>
  <GeoJSONSource id="places" data={places} cluster bind:source>
    <CircleLayer id="clusters" filter={['has', 'point_count']} hoverCursor="pointer" />
    <CircleLayer id="places-dots" filter={['!', ['has', 'point_count']]} />
  </GeoJSONSource>

  <FeatureEvents layers={['clusters']} onclick={expand} />
</MapLibre>`;
