<script lang="ts">
	import type {
		ErrorEvent as MapErrorEvent,
		FilterSpecification,
		GeoJSONFeature,
		Map as MapLibreMap,
		StyleSpecification
	} from 'maplibre-gl';
	import type { FeatureCollection, Point } from 'geojson';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';
	import FeatureMarkers from '#lib/components/overlays/FeatureMarkers.svelte';
	import EpochProbe from './EpochProbe.svelte';

	/**
	 * A 400 x 300 map at [0, 0], zoom 3, with a GeoJSON source `places` and a
	 * `<FeatureMarkers>` in it. Each feature's marker is a `<span>` with
	 * `data-marker` set to its id, each cluster's a `<button>` with
	 * `data-cluster` set to its count, which expands it when clicked.
	 * `drawn` adds a circle layer drawing the source; `show` mounts the
	 * markers; `clusterSnippet` and `markerSnippet` give each snippet.
	 */
	type Props = {
		data: FeatureCollection<Point>;
		mapStyle?: StyleSpecification | string;
		cluster?: boolean;
		promoteId?: string;
		drawn?: boolean;
		show?: boolean;
		markerSnippet?: boolean;
		clusterSnippet?: boolean;
		limit?: number;
		filter?: FilterSpecification;
		keyBy?: (feature: GeoJSONFeature) => string | number | undefined;
		label?: (feature: GeoJSONFeature) => string | undefined;
		tabindex?: number;
		onclick?: (event: { feature: GeoJSONFeature; cluster: { count: number } | null }) => void;
		onmapready?: (map: MapLibreMap) => void;
		onerror?: (event: MapErrorEvent) => void;
		onepoch?: (epoch: number) => void;
	};

	const blank: StyleSpecification = { version: 8, sources: {}, layers: [] };

	let {
		data,
		mapStyle = blank,
		cluster = false,
		promoteId,
		drawn = false,
		show = true,
		markerSnippet = true,
		clusterSnippet = true,
		limit,
		filter,
		keyBy,
		label,
		tabindex,
		onclick,
		onmapready,
		onerror,
		onepoch
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

{#snippet point(feature: GeoJSONFeature)}
	<span data-marker={feature.id ?? feature.properties.name}>{feature.properties.name}</span>
{/snippet}

{#snippet group(feature: GeoJSONFeature, info: { count: number; expand: () => Promise<void> })}
	<button
		type="button"
		data-cluster={info.count}
		data-cluster-id={feature.properties.cluster_id}
		onclick={info.expand}>{info.count}</button
	>
{/snippet}

<MapLibre
	{mapStyle}
	center={[0, 0]}
	zoom={3}
	bind:map
	bind:ready
	{onerror}
	style="width: 400px; height: 300px"
>
	<EpochProbe onepoch={onepoch ?? (() => {})} />
	<GeoJSONSource id="places" {data} {cluster} clusterRadius={40} {promoteId}>
		{#if drawn}
			<CircleLayer id="places-dots" paint={{ 'circle-radius': 3 }} />
		{/if}
		{#if show}
			<FeatureMarkers
				marker={markerSnippet ? point : undefined}
				cluster={clusterSnippet ? group : undefined}
				{limit}
				{filter}
				key={keyBy}
				{label}
				{tabindex}
				{onclick}
			/>
		{/if}
	</GeoJSONSource>
</MapLibre>
