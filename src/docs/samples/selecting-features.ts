/**
 * Code samples of the Selecting features guide. They live in a module rather than in the
 * page's script because Vite's dependency scan reads every line of a Svelte
 * script that starts with `import` as an import, template literals included,
 * and a sample's import cannot be resolved (#95).
 */

export const boxExample = `<script lang="ts">
  import {
    CircleLayer,
    FeatureEvents,
    FeatureState,
    GeoJSONSource,
    MapLibre,
    type MapMouseEvent
  } from 'maplibrex-svelte';
  import type { FeatureCollection, Point } from 'geojson';

  // Points with a unique name, which promoteId makes their id.
  let { places }: { places: FeatureCollection<Point, { name: string }> } = $props();

  type Corner = MapMouseEvent['point'];

  let box = $state<{ start: Corner; end: Corner } | null>(null);
  let selected = $state<Array<string | number>>([]);
  // The <FeatureEvents> nested in the layer below, for its query.
  let dots = $state<FeatureEvents>();

  function press(event: MapMouseEvent) {
    if (!event.originalEvent.shiftKey) return;
    // Keeps this drag from MapLibre: no pan, and no zoom to a box of its own.
    event.preventDefault();
    box = { start: event.point, end: event.point };
  }

  function drag(event: MapMouseEvent) {
    if (box) box = { ...box, end: event.point };
  }

  function release(event: MapMouseEvent) {
    if (!box) return;
    const features = dots?.query([box.start, event.point]) ?? [];
    // A feature drawn across two tiles is found once in each.
    selected = [...new Set(features.flatMap((feature) => feature.id ?? []))];
    box = null;
  }
</script>

<!-- Ends a drag released off the map, where the map sees no mouseup. -->
<svelte:window onmouseup={() => (box = null)} />

<div class="stage">
  <MapLibre
    mapStyle="https://example.com/style.json"
    onmousedown={press}
    onmousemove={drag}
    onmouseup={release}
  >
    <GeoJSONSource id="places" data={places} promoteId="name">
      {#each selected as id (id)}
        <FeatureState {id} state={{ selected: true }} />
      {/each}
      <CircleLayer
        id="places-dots"
        paint={{
          'circle-radius': 6,
          'circle-color': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            '#f59e0b',
            '#0d9488'
          ]
        }}
      >
        <FeatureEvents bind:this={dots} />
      </CircleLayer>
    </GeoJSONSource>
  </MapLibre>

  {#if box}
    <div
      class="box"
      style:left="{Math.min(box.start.x, box.end.x)}px"
      style:top="{Math.min(box.start.y, box.end.y)}px"
      style:width="{Math.abs(box.end.x - box.start.x)}px"
      style:height="{Math.abs(box.end.y - box.start.y)}px"
    ></div>
  {/if}
</div>

<style>
  .stage {
    position: relative;
    height: 400px;
  }

  .box {
    position: absolute;
    border: 1px solid #0d9488;
    background: rgb(13 148 136 / 18%);
    pointer-events: none;
  }
</style>`;
