<script lang="ts" module>
	/** The ways of drawing points the measurement compares. */
	export type Variant =
		| 'markers'
		| 'feature-markers'
		| 'feature-markers-all'
		| 'feature-markers-clustered'
		| 'circle-layer';
</script>

<script lang="ts">
	import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
	import type { FeatureCollection, Point } from 'geojson';
	// As an app loads it: markers are placed by its rules.
	import 'maplibre-gl/dist/maplibre-gl.css';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';
	import Marker from '#lib/components/overlays/Marker.svelte';
	import FeatureMarkers from '#lib/components/overlays/FeatureMarkers.svelte';

	/**
	 * One way of drawing `data` on an 800 x 600 map with a blank style, for
	 * the "Many markers" measurement: a `<Marker>` per feature; a
	 * `<FeatureMarkers>` with its default limit, with no limit, or on a
	 * clustered source; or a circle layer. Every marker is the same dot. No
	 * fade: MapLibre would keep drawing for 300 ms after every move, which
	 * would hide the differences under a wait that is the same for all.
	 */
	type Props = {
		variant: Variant;
		data: FeatureCollection<Point>;
		onmapready?: (map: MapLibreMap) => void;
	};

	let { variant, data, onmapready }: Props = $props();

	const style: StyleSpecification = { version: 8, sources: {}, layers: [] };

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

{#snippet dot()}
	<span class="dot"></span>
{/snippet}

<MapLibre
	mapStyle={style}
	center={[0, 0]}
	zoom={3}
	options={{ fadeDuration: 0 }}
	bind:map
	bind:ready
	style="width: 800px; height: 600px"
>
	{#if variant === 'markers'}
		{#each data.features as feature (feature.id)}
			<Marker lngLat={feature.geometry.coordinates as [number, number]} content={dot} />
		{/each}
	{:else}
		<GeoJSONSource
			id="points"
			{data}
			cluster={variant === 'feature-markers-clustered'}
			clusterRadius={50}
		>
			{#if variant === 'circle-layer'}
				<CircleLayer id="points-dots" paint={{ 'circle-radius': 4, 'circle-color': '#b91c1c' }} />
			{:else}
				<FeatureMarkers
					limit={variant === 'feature-markers-all' ? Infinity : undefined}
					marker={dot}
					cluster={dot}
				/>
			{/if}
		</GeoJSONSource>
	{/if}
</MapLibre>

<style>
	.dot {
		display: block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #b91c1c;
	}
</style>
