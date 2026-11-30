<script lang="ts">
	// MapLibre's stylesheet positions the marker through its classes, so a
	// marker that loses them shows it in its box.
	import 'maplibre-gl/dist/maplibre-gl.css';
	import type { Map as MapLibreMap, PositionAnchor, StyleSpecification } from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import CustomControl from '#lib/components/controls/CustomControl.svelte';
	import Marker from '#lib/components/overlays/Marker.svelte';

	type Props = {
		/** The `class` of a marker with `content`. */
		markerClass?: string;
		/**
		 * The marker's `anchor`, which is constructor-only: changing it builds
		 * a new marker on the same content element. Named apart because the
		 * test renderer takes an `anchor` key as a mount option.
		 */
		markerAnchor?: PositionAnchor;
		/** The `class` of a `<CustomControl>`. */
		controlClass?: string;
		onmapready?: (map: MapLibreMap) => void;
	};

	let { markerClass, markerAnchor, controlClass, onmapready }: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

<MapLibre
	mapStyle={emptyStyle}
	center={[0, 0]}
	zoom={3}
	bind:map
	bind:ready
	style="width: 400px; height: 300px"
>
	<Marker lngLat={[10, 0]} class={markerClass} anchor={markerAnchor}>
		{#snippet content()}
			<span data-testid="class-marker">Store</span>
		{/snippet}
	</Marker>

	<CustomControl class={controlClass}>
		<span data-testid="class-control">Custom</span>
	</CustomControl>
</MapLibre>
