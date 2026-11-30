<script lang="ts">
	import type {
		AddProtocolAction,
		ErrorEvent as MapErrorEvent,
		Map as MapLibreMap,
		StyleSpecification
	} from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import Protocol from '#lib/components/data/Protocol.svelte';

	/**
	 * A map and two `<Protocol>` components that claim the same `scheme`, one
	 * for each handler given, in this order: `first`, then `second`. Unset, a
	 * handler's component is not rendered. With `inside`, both sit inside
	 * `<MapLibre>`, otherwise above it.
	 */
	type Props = {
		scheme: string;
		first?: AddProtocolAction;
		second?: AddProtocolAction;
		inside?: boolean;
		onmapready?: (map: MapLibreMap) => void;
		onerror?: (event: MapErrorEvent) => void;
	};

	let { scheme, first, second, inside = false, onmapready, onerror }: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

{#snippet protocols()}
	{#if first}<Protocol name={scheme} handler={first} />{/if}
	{#if second}<Protocol name={scheme} handler={second} />{/if}
{/snippet}

{#if !inside}{@render protocols()}{/if}

<MapLibre
	mapStyle={emptyStyle}
	center={[0, 0]}
	zoom={2}
	bind:map
	bind:ready
	{onerror}
	style="width: 200px; height: 200px"
>
	{#if inside}{@render protocols()}{/if}
</MapLibre>
