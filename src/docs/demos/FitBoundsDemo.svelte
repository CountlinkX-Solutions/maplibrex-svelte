<script lang="ts">
	import type { FeatureCollection, Point } from 'geojson';
	import {
		CircleLayer,
		FitBounds,
		GeoJSONSource,
		MapLibre,
		type LngLatBoundsLike,
		type LngLatBoundsTuple
	} from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { WORLD_STYLE } from './data.js';

	const REGIONS: Record<string, Array<[string, number, number]>> = {
		Europe: [
			['Lisbon', -9.14, 38.72],
			['Paris', 2.35, 48.86],
			['Berlin', 13.4, 52.52],
			['Rome', 12.5, 41.9],
			['Warsaw', 21.01, 52.23],
			['Stockholm', 18.07, 59.33]
		],
		'South America': [
			['Bogotá', -74.07, 4.71],
			['Lima', -77.04, -12.05],
			['Santiago', -70.67, -33.45],
			['Buenos Aires', -58.38, -34.6],
			['São Paulo', -46.63, -23.55]
		],
		'East Asia': [
			['Beijing', 116.4, 39.9],
			['Seoul', 126.98, 37.57],
			['Tokyo', 139.69, 35.69],
			['Taipei', 121.56, 25.03],
			['Manila', 120.98, 14.6]
		]
	};

	const EMPTY: FeatureCollection<Point> = { type: 'FeatureCollection', features: [] };

	let results = $state.raw(EMPTY);
	let loading = $state<string | null>(null);
	let showAll = $state(0);
	let visibleBounds = $state<LngLatBoundsTuple | null>(null);

	const shown = $derived(
		visibleBounds
			? visibleBounds.map(([lng, lat]) => `${lng.toFixed(1)}, ${lat.toFixed(1)}`).join(' → ')
			: '—'
	);

	/** The corners around every result, or nothing to fit to before the first arrives. */
	const resultBounds = $derived.by((): LngLatBoundsLike | undefined => {
		const points = results.features.map((feature) => feature.geometry.coordinates);
		if (points.length === 0) return undefined;
		const lngs = points.map(([lng]) => lng);
		const lats = points.map(([, lat]) => lat);
		return [
			[Math.min(...lngs), Math.min(...lats)],
			[Math.max(...lngs), Math.max(...lats)]
		];
	});

	/** Stands in for a search request: the results arrive after the map is up. */
	function search(region: string) {
		loading = region;
		setTimeout(() => {
			results = {
				type: 'FeatureCollection',
				features: REGIONS[region].map(([name, lng, lat]) => ({
					type: 'Feature',
					properties: { name },
					geometry: { type: 'Point', coordinates: [lng, lat] }
				}))
			};
			loading = null;
		}, 600);
	}

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Fit to results that arrive later"
	caption="Each search answers after the map is up, and FitBounds fits the camera to the results with 40 pixels of padding, without the raw map. Pan away, then fit again: refit fits to the same bounds, which a new array with the same corners would not. visibleBounds, south-west to north-east, changes once each move ends, which is when an app would load what is in view."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[0, 20]}
		zoom={1}
		bind:visibleBounds
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<GeoJSONSource id="fit-results" data={results}>
			<CircleLayer
				id="fit-results-dots"
				paint={{
					'circle-radius': 6,
					'circle-color': '#0d9488',
					'circle-stroke-color': '#ffffff',
					'circle-stroke-width': 1.5
				}}
			/>
		</GeoJSONSource>

		<FitBounds bounds={resultBounds} padding={40} maxZoom={6} refit={showAll} />
	</MapLibre>

	{#snippet controls()}
		{#each Object.keys(REGIONS) as region (region)}
			<button type="button" disabled={loading !== null} onclick={() => search(region)}>
				{loading === region ? 'Searching…' : region}
			</button>
		{/each}
		<button type="button" disabled={resultBounds === undefined} onclick={() => (showAll += 1)}>
			Fit again
		</button>
		<span><strong>visibleBounds</strong> {shown}</span>
	{/snippet}
</DemoFrame>
