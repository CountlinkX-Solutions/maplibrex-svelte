<script lang="ts">
	import { MapLibre, NavigationControl, Projection } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { WORLD_STYLE } from './data.js';

	let globe = $state(true);

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Projection as a mountable component"
	caption="Unchecking removes the component, and the map goes back to whatever the style declared — not to a hardcoded mercator."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[10, 30]}
		zoom={1.6}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<NavigationControl />
		{#if globe}
			<Projection type="globe" />
		{/if}
	</MapLibre>

	{#snippet controls()}
		<label>
			<input type="checkbox" bind:checked={globe} />
			mount &lt;Projection type="globe" /&gt;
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
