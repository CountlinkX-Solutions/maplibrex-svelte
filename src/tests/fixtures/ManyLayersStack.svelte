<script lang="ts">
	import type { ErrorEvent, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import BackgroundLayer from '#lib/components/layers/BackgroundLayer.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';

	/**
	 * `count` circle layers `circle-0`, `circle-1`, ... nested in a GeoJSON
	 * source `s`, between two background layers, so a test can unmount many
	 * layers in one update: the layers alone, or the source with them.
	 */
	type Props = {
		count: number;
		showSource?: boolean;
		showLayers?: boolean;
		onmapready?: (map: MapLibreMap) => void;
		onerror?: (event: ErrorEvent) => void;
	};

	let { count, showSource = true, showLayers = true, onmapready, onerror }: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };
	const points = {
		type: 'FeatureCollection' as const,
		features: [
			{
				type: 'Feature' as const,
				properties: {},
				geometry: { type: 'Point' as const, coordinates: [0, 0] }
			}
		]
	};

	const ids = $derived(Array.from({ length: count }, (_, index) => `circle-${index}`));

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

<MapLibre
	mapStyle={emptyStyle}
	center={[0, 0]}
	zoom={2}
	bind:map
	bind:ready
	{onerror}
	style="width: 320px; height: 240px"
>
	<BackgroundLayer id="bottom" />
	{#if showSource}
		<GeoJSONSource id="s" data={points}>
			{#if showLayers}
				{#each ids as id (id)}
					<CircleLayer {id} />
				{/each}
			{/if}
		</GeoJSONSource>
	{/if}
	<BackgroundLayer id="top" />
</MapLibre>
