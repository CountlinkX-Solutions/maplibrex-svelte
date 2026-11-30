<script lang="ts">
	import type {
		ErrorEvent,
		GeoJSONSource as MapLibreGeoJSONSource,
		LngLatLike,
		Map as MapLibreMap,
		StyleSpecification
	} from 'maplibre-gl';
	import type { Feature, FeatureCollection, Point } from 'geojson';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import FeatureEvents from '#lib/components/data/FeatureEvents.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import type { FeatureEvent } from '#lib/types.js';

	/**
	 * The cluster recipe of the docs, as an app writes it: clustered points, a
	 * click on a cluster asks the bound source for the zoom at which it splits
	 * and for its points, and moves the camera through the bound camera props.
	 * No `bind:map`. `onexpand` receives what the click found; `onmap` the map
	 * once it has loaded, for the test to read and click on.
	 */
	type Props = {
		data: FeatureCollection<Point>;
		onexpand?: (expansion: { zoom: number; leaves: Feature[]; center: LngLatLike }) => void;
		onmap?: (map: MapLibreMap) => void;
		onerror?: (event: ErrorEvent) => void;
	};

	let { data, onexpand, onmap, onerror }: Props = $props();

	const style: StyleSpecification = { version: 8, sources: {}, layers: [] };

	let center = $state<LngLatLike>([0, 0]);
	let zoom = $state(2);
	let source = $state<MapLibreGeoJSONSource | null>(null);
	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	async function expand({ features }: FeatureEvent) {
		const cluster = features[0];
		if (!cluster || !source) return;

		const id = cluster.properties.cluster_id as number;
		const expansionZoom = await source.getClusterExpansionZoom(id);
		const leaves = await source.getClusterLeaves(id, Infinity, 0);

		center = (cluster.geometry as Point).coordinates as [number, number];
		zoom = expansionZoom;
		onexpand?.({ zoom: expansionZoom, leaves, center });
	}

	$effect(() => {
		if (ready && map) onmap?.(map);
	});
</script>

<MapLibre
	mapStyle={style}
	bind:center
	bind:zoom
	cameraMode="jump"
	bind:map
	bind:ready
	{onerror}
	style="width: 320px; height: 240px"
>
	<GeoJSONSource id="places" {data} cluster clusterRadius={50} bind:source>
		<CircleLayer
			id="clusters"
			filter={['has', 'point_count']}
			paint={{ 'circle-radius': 20, 'circle-color': '#0d9488' }}
		/>
		<CircleLayer
			id="places-points"
			filter={['!', ['has', 'point_count']]}
			paint={{ 'circle-radius': 4, 'circle-color': '#b91c1c' }}
		/>
	</GeoJSONSource>

	<FeatureEvents layers={['clusters']} onclick={expand} />
</MapLibre>
