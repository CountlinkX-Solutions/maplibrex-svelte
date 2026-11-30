<script lang="ts">
	import { AttributionControl, MapLibre, NavigationControl } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { WORLD_STYLE } from './data.js';

	let compact = $state(false);
	let credit = $state(true);

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Credit where the tiles came from"
	caption="Most tile providers require this, and the map adds one by default — so pass attributionControl: false in options before adding your own, or you get two. customAttributionText shows a credit as plain text, angle brackets and all."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[6, 46]}
		zoom={3}
		options={{ attributionControl: false }}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<NavigationControl />
		<AttributionControl
			{compact}
			customAttributionText={credit ? 'Survey data © <Your organisation>' : undefined}
		/>
	</MapLibre>

	{#snippet controls()}
		<label><input type="checkbox" bind:checked={compact} /> compact</label>
		<label><input type="checkbox" bind:checked={credit} /> text credit</label>
	{/snippet}
</DemoFrame>

<style>
	label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
</style>
