<script lang="ts">
	import { CircleLayer, FillLayer, GeoJSONSource, MapLibre } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { CITIES, WORLD_STYLE, grid } from './data.js';

	const cells = grid();

	let below = $state(true);

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="beforeId places one layer by name"
	caption="The cells come after the cities in the markup, so without beforeId they are drawn over them. With beforeId naming the cities layer, the same layer goes directly below it, and unsetting it puts the layer back where the markup has it."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[0, 46]}
		zoom={3}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<GeoJSONSource id="order-cities" data={CITIES}>
			<CircleLayer
				id="order-cities-dots"
				paint={{
					'circle-radius': 7,
					'circle-color': '#b91c1c',
					'circle-stroke-width': 2,
					'circle-stroke-color': '#ffffff'
				}}
			/>
		</GeoJSONSource>

		<GeoJSONSource id="order-cells" data={cells}>
			<FillLayer
				id="order-cells-fill"
				beforeId={below ? 'order-cities-dots' : undefined}
				paint={{ 'fill-color': '#0d9488', 'fill-opacity': 0.85 }}
			/>
		</GeoJSONSource>
	</MapLibre>

	{#snippet controls()}
		<label>
			<input type="checkbox" bind:checked={below} />
			<code>beforeId="order-cities-dots"</code> on the cells
		</label>
	{/snippet}
</DemoFrame>
