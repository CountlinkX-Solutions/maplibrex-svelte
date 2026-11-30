<script lang="ts">
	import { browser } from '$app/env';
	import { GeoJSONSource, Image, MapLibre, SymbolLayer } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { CITIES, WORLD_STYLE, ringIcon } from './data.js';

	// Generated in code rather than fetched, so the icon needs no network request.
	// Guarded on browser because ImageData does not exist while this page is
	// prerendered in Node.
	const icon = $derived(browser ? ringIcon() : null);

	let registered = $state(true);

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="A generated icon behind a symbol layer"
	caption="Unregistering the image leaves the symbol layer with nothing to draw — which is exactly what the map reports through onstyleimagemissing."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[6, 46]}
		zoom={3.4}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		{#if registered && icon}
			<Image id="ring" image={icon} pixelRatio={2} />
		{/if}

		<GeoJSONSource id="icon-cities" data={CITIES}>
			<SymbolLayer
				id="icon-cities-symbols"
				layout={{ 'icon-image': 'ring', 'icon-allow-overlap': true }}
			/>
		</GeoJSONSource>
	</MapLibre>

	{#snippet controls()}
		<label>
			<input type="checkbox" bind:checked={registered} />
			mount &lt;Image id="ring" /&gt;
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
