<script lang="ts">
	import type { GeoJSONSource as MapLibreGeoJSONSource } from 'maplibre-gl';
	import type { Point } from 'geojson';
	import {
		CircleLayer,
		FeatureEvents,
		GeoJSONSource,
		MapLibre,
		SymbolLayer,
		type FeatureEvent,
		type LngLatLike
	} from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { DEMO_FONT, WORLD_STYLE, scatter } from './data.js';

	const points = scatter(400);
	const START = { center: [5, 45] as LngLatLike, zoom: 3 };

	let center = $state<LngLatLike>(START.center);
	let zoom = $state(START.zoom);
	let source = $state<MapLibreGeoJSONSource | null>(null);
	let clicked = $state<{ count: number; weight: number; zoom: number } | null>(null);

	// The source answers both questions from its worker, so each is a promise.
	async function expand({ features }: FeatureEvent) {
		const cluster = features[0];
		if (!cluster || !source) return;

		const id = cluster.properties.cluster_id as number;
		const [expansionZoom, leaves] = await Promise.all([
			source.getClusterExpansionZoom(id),
			source.getClusterLeaves(id, Infinity, 0)
		]);

		clicked = {
			count: leaves.length,
			weight: leaves.reduce((sum, leaf) => sum + (leaf.properties?.weight ?? 0), 0),
			zoom: expansionZoom
		};
		center = (cluster.geometry as Point).coordinates as [number, number];
		zoom = expansionZoom;
	}

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Zoom into a cluster, without the raw map"
	caption="FeatureEvents hands the click the cluster under it, and bind:source gives the GeoJSON source instance, which answers getClusterExpansionZoom and getClusterLeaves. The camera moves through the bound center and zoom, so the map is never reached for."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		bind:center
		bind:zoom
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<GeoJSONSource
			id="cluster-points"
			data={points}
			cluster
			clusterRadius={45}
			clusterMaxZoom={12}
			bind:source
		>
			<CircleLayer
				id="cluster-circles"
				filter={['has', 'point_count']}
				paint={{
					'circle-color': ['step', ['get', 'point_count'], '#5eead4', 20, '#0d9488', 60, '#115e59'],
					'circle-radius': ['step', ['get', 'point_count'], 14, 20, 19, 60, 25],
					'circle-stroke-width': 2,
					'circle-stroke-color': '#ffffff'
				}}
				hoverCursor="pointer"
			/>
			<SymbolLayer
				id="cluster-counts"
				filter={['has', 'point_count']}
				layout={{
					'text-field': ['get', 'point_count_abbreviated'],
					'text-font': DEMO_FONT,
					'text-size': 12,
					'text-allow-overlap': true
				}}
				paint={{ 'text-color': '#ffffff' }}
			/>
			<CircleLayer
				id="cluster-singles"
				filter={['!', ['has', 'point_count']]}
				paint={{
					'circle-color': '#b91c1c',
					'circle-radius': 5,
					'circle-stroke-width': 1.5,
					'circle-stroke-color': '#ffffff'
				}}
			/>
		</GeoJSONSource>

		<FeatureEvents layers={['cluster-circles']} onclick={expand} />
	</MapLibre>

	{#snippet controls()}
		<button
			type="button"
			onclick={() => {
				center = START.center;
				zoom = START.zoom;
				clicked = null;
			}}
		>
			Zoom out
		</button>
		<span><strong>points</strong> {clicked?.count ?? '—'}</span>
		<span><strong>total weight</strong> {clicked?.weight ?? '—'}</span>
		<span><strong>splits at zoom</strong> {clicked?.zoom ?? '—'}</span>
	{/snippet}
</DemoFrame>
