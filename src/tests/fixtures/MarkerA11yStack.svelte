<script lang="ts">
	import type { Map as MapLibreMap, MapMouseEvent, StyleSpecification } from 'maplibre-gl';
	import type { AriaRole } from 'svelte/elements';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import Marker from '#lib/components/overlays/Marker.svelte';
	import Popup from '#lib/components/overlays/Popup.svelte';

	type Props = {
		/** A `content` snippet in place of MapLibre's pin. */
		custom?: boolean;
		/** Puts a button inside the custom content. */
		innerButton?: boolean;
		label?: string;
		role?: AriaRole;
		tabindex?: number;
		draggable?: boolean;
		/** Nests a `<Popup>` in the marker. */
		withPopup?: boolean;
		onmarkerclick?: (event: { originalEvent: MouseEvent }) => void;
		onmapclick?: (event: MapMouseEvent) => void;
		onpopupopen?: () => void;
		onpopupclose?: () => void;
		onmapready?: (map: MapLibreMap) => void;
	};

	let {
		custom = true,
		innerButton = false,
		label,
		role,
		tabindex,
		draggable,
		withPopup = false,
		onmarkerclick,
		onmapclick,
		onpopupopen,
		onpopupclose,
		onmapready
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

{#snippet customContent()}
	{#if innerButton}
		<button type="button" data-testid="inner-button">Store</button>
	{:else}
		<span data-testid="custom-content">Store</span>
	{/if}
{/snippet}

<MapLibre
	mapStyle={emptyStyle}
	center={[0, 0]}
	zoom={3}
	onclick={onmapclick}
	bind:map
	bind:ready
	style="width: 400px; height: 300px"
>
	<Marker
		lngLat={[0, 0]}
		content={custom ? customContent : undefined}
		aria-label={label}
		{role}
		{tabindex}
		{draggable}
		onclick={onmarkerclick}
	>
		{#if withPopup}
			<Popup onopen={onpopupopen} onclose={onpopupclose}>
				<p>Main street</p>
			</Popup>
		{/if}
	</Marker>
</MapLibre>
