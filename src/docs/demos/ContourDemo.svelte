<script lang="ts">
	import type { StyleSpecification } from 'maplibre-gl';
	import {
		HillshadeLayer,
		LineLayer,
		MapLibre,
		NavigationControl,
		RasterDEMSource,
		SymbolLayer,
		VectorSource
	} from '#lib/index.js';
	import { ContourProtocol } from '#lib/contour/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { DEMO_FONT, DEMO_GLYPHS, TERRAIN_ATTRIBUTION, TERRAIN_TILES } from './data.js';

	const style: StyleSpecification = {
		version: 8,
		glyphs: DEMO_GLYPHS,
		sources: {},
		layers: [{ id: 'paper', type: 'background', paint: { 'background-color': '#f4efe4' } }]
	};

	let feet = $state(false);
	let hillshade = $state(true);

	// Round numbers of either unit: from zoom 11 up, each pair is the distance
	// between lines and between labelled ones.
	const thresholds = $derived(
		feet
			? { 11: [200, 1000], 12: [100, 500], 13: [50, 250], 14: [20, 100] }
			: { 11: [50, 250], 12: [25, 100], 13: [20, 100], 14: [10, 50] }
	);
	const unit = $derived(feet ? ' ft' : ' m');

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Contour lines drawn in the browser"
	caption="The lines are computed on this page, in a web worker, from the same elevation tiles the hillshade reads, each fetched once for both. Switching units only changes the contour tile URL: the elevation stays cached. The elevation comes from Mapterhorn's public terrain tiles, which the terrain demos also read, so the demo depends on that host."
>
	<MapLibre
		mapStyle={style}
		center={[7.6586, 45.9763]}
		zoom={13}
		minZoom={11}
		options={{ maxZoom: 16 }}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<NavigationControl />

		<ContourProtocol
			url={TERRAIN_TILES}
			maxzoom={12}
			overzoom={1}
			{thresholds}
			multiplier={feet ? 3.28084 : 1}
		>
			{#snippet children({ demUrl, contourUrl })}
				<RasterDEMSource
					id="contour-dem"
					tiles={[demUrl]}
					encoding="terrarium"
					tileSize={512}
					maxzoom={12}
					attribution={TERRAIN_ATTRIBUTION}
				>
					<HillshadeLayer
						id="contour-hillshade"
						visible={hillshade}
						paint={{
							'hillshade-exaggeration': 0.35,
							'hillshade-shadow-color': '#5c4a33',
							'hillshade-highlight-color': '#fffaf0'
						}}
					/>
				</RasterDEMSource>

				<VectorSource id="contours" tiles={[contourUrl]} maxzoom={15}>
					<LineLayer
						id="contour-lines"
						sourceLayer="contours"
						paint={{
							'line-color': '#8a6a42',
							'line-opacity': 0.7,
							'line-width': ['match', ['get', 'level'], 1, 1.2, 0.5]
						}}
					/>
					<SymbolLayer
						id="contour-labels"
						sourceLayer="contours"
						filter={['>', ['get', 'level'], 0]}
						layout={{
							'symbol-placement': 'line',
							'text-field': ['concat', ['number-format', ['get', 'ele'], {}], unit],
							'text-font': DEMO_FONT,
							'text-size': 11
						}}
						paint={{
							'text-color': '#5c4a33',
							'text-halo-color': '#f4efe4',
							'text-halo-width': 1.5
						}}
					/>
				</VectorSource>
			{/snippet}
		</ContourProtocol>
	</MapLibre>

	{#snippet controls()}
		<label>
			<input type="checkbox" bind:checked={feet} />
			feet
		</label>
		<label>
			<input type="checkbox" bind:checked={hillshade} />
			hillshade
		</label>
	{/snippet}
</DemoFrame>

<style>
	label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
</style>
