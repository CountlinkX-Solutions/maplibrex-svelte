<script lang="ts">
	import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import Marker from '#lib/components/overlays/Marker.svelte';

	/**
	 * `count` markers with custom content, spread over the view, for the
	 * mount time spec: the content and the nested blocks of every marker are
	 * rendered, as in an app.
	 */
	type Props = {
		count: number;
		onmapready?: (map: MapLibreMap) => void;
	};

	let { count, onmapready }: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	const positions = $derived(
		Array.from(
			{ length: count },
			(_, index) =>
				[((index * 37) % 600) / 10 - 30, ((index * 53) % 400) / 10 - 20] as [number, number]
		)
	);

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

{#snippet dot()}
	<span class="count-dot"></span>
{/snippet}

<MapLibre
	mapStyle={emptyStyle}
	center={[0, 0]}
	zoom={3}
	bind:map
	bind:ready
	style="width: 400px; height: 300px"
>
	{#each positions as lngLat, index (index)}
		<Marker {lngLat} content={dot} />
	{/each}
</MapLibre>
