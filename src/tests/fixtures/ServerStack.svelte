<script lang="ts">
	import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import NavigationControl from '#lib/components/controls/NavigationControl.svelte';
	import CustomControl from '#lib/components/controls/CustomControl.svelte';
	import FeatureState from '#lib/components/data/FeatureState.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';
	import FeatureMarkers from '#lib/components/overlays/FeatureMarkers.svelte';
	import Marker from '#lib/components/overlays/Marker.svelte';
	import Popup from '#lib/components/overlays/Popup.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import Light from '#lib/components/style/Light.svelte';
	import type { MapStatus } from '#lib/types.js';

	/**
	 * A map with one of each kind of child, for rendering on the server: what
	 * reaches the HTML before the map exists in the browser.
	 */
	const style: StyleSpecification = { version: 8, sources: {}, layers: [] };

	// Unset, as an app may leave them: what the server shows is the value
	// each binding starts from.
	let status = $state<MapStatus>();
	let ready = $state<boolean>();
	let map = $state<MapLibreMap | null>();
</script>

<div class="frame">
	<MapLibre
		mapStyle={style}
		class="shop-map"
		style="height: 300px"
		aria-label="Shops"
		bind:status
		bind:ready
		bind:map
	>
		{#snippet fallback()}
			<p data-testid="fallback">No map here.</p>
		{/snippet}

		<NavigationControl />
		<CustomControl><button type="button">Reset</button></CustomControl>
		<GeoJSONSource id="shops" data={{ type: 'FeatureCollection', features: [] }}>
			<FeatureState id={1} state={{ selected: true }} />
			<CircleLayer id="shops-dots" />
			<FeatureMarkers>
				{#snippet marker()}<span data-testid="feature-marker">Shop</span>{/snippet}
			</FeatureMarkers>
		</GeoJSONSource>
		<Light intensity={0.3} />
		<Marker lngLat={[0, 0]}>
			{#snippet content()}<span data-testid="marker">Shop</span>{/snippet}
			<Popup><span data-testid="popup">Open</span></Popup>
		</Marker>
	</MapLibre>
</div>

<p data-testid="bindings">{String(status)} {String(ready)} {String(map)}</p>
