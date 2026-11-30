<script lang="ts">
	import type { FeatureCollection, Point } from 'geojson';
	import { FeatureMarkers, GeoJSONSource, MapLibre } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { WORLD_STYLE, scatter } from './data.js';

	// With ids, so that each marker moves with its feature instead of being built anew.
	const points: FeatureCollection<Point, { weight: number }> = {
		type: 'FeatureCollection',
		features: scatter(1_000).features.map((feature, index) => ({ ...feature, id: index + 1 }))
	};

	let clustered = $state(true);

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="A thousand points as Svelte markers"
	caption="FeatureMarkers renders a snippet for each point in view, and a snippet of its own for each cluster, whose button zooms to where it splits. Markers that stay in view move with the map, and those that leave it are unmounted."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[5, 45]}
		zoom={3.5}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<GeoJSONSource id="many-points" data={points} cluster={clustered} clusterRadius={50}>
			<FeatureMarkers
				label={(feature) =>
					feature.properties.cluster ? undefined : `Weight ${feature.properties.weight}`}
			>
				{#snippet marker(feature)}
					<span class="point">{feature.properties.weight}</span>
				{/snippet}
				{#snippet cluster(feature, { count, expand })}
					<button
						type="button"
						class="cluster"
						aria-label={`Zoom into ${count} points`}
						onclick={expand}
					>
						{feature.properties.point_count_abbreviated}
					</button>
				{/snippet}
			</FeatureMarkers>
		</GeoJSONSource>
	</MapLibre>

	{#snippet controls()}
		<label>
			<input type="checkbox" bind:checked={clustered} />
			clustered
		</label>
	{/snippet}
</DemoFrame>

<style>
	.point {
		display: grid;
		place-items: center;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		background: #b91c1c;
		color: #fff;
		font:
			600 0.7rem/1 system-ui,
			sans-serif;
		box-shadow: 0 0 0 2px #fff;
	}

	.cluster {
		min-width: 2.2rem;
		height: 2.2rem;
		padding: 0 0.4rem;
		border: 2px solid #fff;
		border-radius: 999px;
		background: #0d9488;
		color: #fff;
		font:
			650 0.8rem/1 system-ui,
			sans-serif;
		cursor: pointer;
	}
</style>
