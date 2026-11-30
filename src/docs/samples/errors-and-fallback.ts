/**
 * Code samples of the Errors and fallback guide. They live in a module rather than in the
 * page's script because Vite's dependency scan reads every line of a Svelte
 * script that starts with `import` as an import, template literals included,
 * and a sample's import cannot be resolved (#95).
 */

export const onerrorExample = `<script lang="ts">
  import { MapLibre } from 'maplibrex-svelte';
</script>

<div style="height: 400px">
  <MapLibre
    mapStyle="https://example.com/style.json"
    onerror={(event) => console.warn('Map error:', event.error.message)}
  />
</div>`;

export const statusExample = `<script lang="ts">
  import { MapLibre, type MapStatus } from 'maplibrex-svelte';

  let status = $state<MapStatus>('loading');
  let error = $state<Error | null>(null);
</script>

<div style="height: 400px">
  <MapLibre mapStyle="https://example.com/style.json" bind:status bind:error />
</div>

{#if status === 'loading'}
  <p>Loading the map…</p>
{:else if status === 'error'}
  <p role="alert">The map could not be shown: {error?.message}</p>
{/if}`;

export const backupExample = `<script lang="ts">
  import { MapLibre, type MapLibreMap, type MapStatus } from 'maplibrex-svelte';

  const primaryStyle = 'https://example.com/style.json';
  const backupStyle = 'https://example.com/backup-style.json';

  let mapStyle = $state(primaryStyle);
  let status = $state<MapStatus>('loading');
  let map = $state<MapLibreMap | null>(null);

  // The map exists, so its style failed: load the backup, once.
  $effect(() => {
    if (map && status === 'error' && mapStyle === primaryStyle) mapStyle = backupStyle;
  });
</script>

<div style="height: 400px">
  <MapLibre {mapStyle} bind:status bind:map />
</div>`;

export const fallbackExample = `<script lang="ts">
  import { MapLibre } from 'maplibrex-svelte';
</script>

<div style="height: 400px">
  <MapLibre mapStyle="https://example.com/style.json">
    {#snippet fallback({ error })}
      <p>The map cannot be shown in this browser ({error.name}).</p>
    {/snippet}
  </MapLibre>
</div>`;
