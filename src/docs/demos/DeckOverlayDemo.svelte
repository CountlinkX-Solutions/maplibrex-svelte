<script lang="ts">
	import type { PickingInfo } from '@deck.gl/core';
	import type { ArcLayer, ScatterplotLayer } from '@deck.gl/layers';
	import type { DeckOverlay } from '#lib/deckgl/index.js';
	import { CircleLayer, GeoJSONSource, MapLibre, NavigationControl } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { CITIES, WORLD_STYLE, scatter } from './data.js';

	type Sample = { position: [number, number]; weight: number };
	type Route = { name: string; from: [number, number]; to: [number, number] };

	const samples: Sample[] = scatter(1500).features.map((feature) => ({
		position: feature.geometry.coordinates as [number, number],
		weight: feature.properties.weight
	}));

	const hub = CITIES.features.find((city) => city.properties.name === 'Brussels')!;
	const routes: Route[] = CITIES.features
		.filter((city) => city !== hub)
		.map((city) => ({
			name: `Brussels to ${city.properties.name}`,
			from: hub.geometry.coordinates as [number, number],
			to: city.geometry.coordinates as [number, number]
		}));

	// deck.gl outweighs every other demo together, and the reference loads
	// every demo on every page, so this one fetches it when it mounts.
	let deck = $state<{
		DeckOverlay: typeof DeckOverlay;
		ScatterplotLayer: typeof ScatterplotLayer;
		ArcLayer: typeof ArcLayer;
	} | null>(null);

	$effect(() => {
		let live = true;
		Promise.all([import('#lib/deckgl/index.js'), import('@deck.gl/layers')]).then(
			([entry, layers]) => {
				if (live) deck = { ...layers, DeckOverlay: entry.DeckOverlay };
			}
		);
		return () => {
			live = false;
		};
	});

	let interleaved = $state(true);
	let hovered = $state('nothing');

	const layers = $derived(
		deck
			? [
					// deck.gl's types leave beforeId out; the second parameter adds it.
					new deck.ScatterplotLayer<Sample, { beforeId?: string }>({
						id: 'deck-demo-samples',
						data: samples,
						getPosition: (sample) => sample.position,
						getRadius: (sample) => 3 + sample.weight,
						radiusUnits: 'pixels',
						getFillColor: [13, 148, 136, 140],
						pickable: true,
						// Interleaved, below the city dots of the library's layer.
						beforeId: 'deck-demo-city-dots'
					}),
					new deck.ArcLayer<Route>({
						id: 'deck-demo-routes',
						data: routes,
						getSourcePosition: (route) => route.from,
						getTargetPosition: (route) => route.to,
						getSourceColor: [217, 119, 6],
						getTargetColor: [124, 58, 237],
						getWidth: 2,
						pickable: true
					})
				]
			: []
	);

	function describe(info: PickingInfo<Sample | Route>): string {
		const object = info.object;
		if (!object) return 'nothing';
		return 'weight' in object ? `a point of weight ${object.weight}` : object.name;
	}

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="deck.gl layers with the map, interleaved or over it"
	caption="Points generated on this page and arcs between the cities, drawn by deck.gl. Interleaved, the points sit below the red city dots, which a layer component of the library draws, because their layer names that one in beforeId, and the arcs above everything. Overlaid, deck.gl draws all of them on a canvas of its own over the map, and the points cover the dots. Switching makes a new overlay; the layers stay the same objects. The basemap is the world map served with this site."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[8, 47]}
		zoom={3.4}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<NavigationControl />

		<GeoJSONSource id="deck-demo-cities" data={CITIES}>
			<CircleLayer
				id="deck-demo-city-dots"
				paint={{
					'circle-radius': 6,
					'circle-color': '#b91c1c',
					'circle-stroke-width': 2,
					'circle-stroke-color': '#ffffff'
				}}
			/>
		</GeoJSONSource>

		{#if deck}
			<deck.DeckOverlay
				{layers}
				{interleaved}
				onHover={(info: PickingInfo<Sample | Route>) => (hovered = describe(info))}
			/>
		{/if}
	</MapLibre>

	{#snippet controls()}
		<label>
			<input type="checkbox" bind:checked={interleaved} />
			<code>interleaved</code>
		</label>
		<span><strong>under the pointer</strong> {hovered}</span>
	{/snippet}
</DemoFrame>
