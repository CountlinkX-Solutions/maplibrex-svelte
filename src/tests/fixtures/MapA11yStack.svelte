<script lang="ts">
	import type { MapOptions, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
	import type { AriaRole } from 'svelte/elements';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import Popup from '#lib/components/overlays/Popup.svelte';
	import type { CameraMode } from '#lib/types.js';

	type Props = {
		label?: string;
		labelledby?: string;
		describedby?: string;
		role?: AriaRole;
		options?: Partial<MapOptions>;
		zoom?: number;
		cameraMode?: CameraMode;
		/** Opens a standalone popup holding a button. */
		popupOpen?: boolean;
		focusAfterOpen?: boolean;
		onmapready?: (map: MapLibreMap) => void;
	};

	let {
		label,
		labelledby,
		describedby,
		role,
		options,
		zoom = 2,
		cameraMode,
		popupOpen = false,
		focusAfterOpen,
		onmapready
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

<h2 id="map-heading">Stores near you</h2>
<p id="map-keys">Arrow keys pan the map.</p>

<MapLibre
	mapStyle={emptyStyle}
	center={[0, 0]}
	{zoom}
	{cameraMode}
	{options}
	aria-label={label}
	aria-labelledby={labelledby}
	aria-describedby={describedby}
	{role}
	bind:map
	bind:ready
	style="width: 400px; height: 300px"
>
	<Popup lngLat={[0, 0]} open={popupOpen} {focusAfterOpen}>
		<p>Main street</p>
		<button type="button" data-testid="popup-action">Directions</button>
	</Popup>
</MapLibre>
