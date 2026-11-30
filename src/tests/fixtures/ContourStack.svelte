<script lang="ts">
	import type {
		ErrorEvent as MapErrorEvent,
		Map as MapLibreMap,
		StyleSpecification
	} from 'maplibre-gl';
	import type { ComponentProps } from 'svelte';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import RasterDEMSource from '#lib/components/sources/RasterDEMSource.svelte';
	import VectorSource from '#lib/components/sources/VectorSource.svelte';
	import HillshadeLayer from '#lib/components/layers/HillshadeLayer.svelte';
	import LineLayer from '#lib/components/layers/LineLayer.svelte';
	import { ContourProtocol } from '#lib/contour/index.js';

	/**
	 * A map with a `<ContourProtocol>` given the props of its own, inside the
	 * map or, with `placement: 'around'`, around it. Its children add a
	 * raster-dem source `dem`, drawn by a hillshade layer, reading the DEM tile
	 * URL, and a vector source `contours`, drawn by a line layer, reading the
	 * contour tile URL. `show` mounts the component, and `hillshade` the DEM
	 * source.
	 */
	type Props = Omit<ComponentProps<typeof ContourProtocol>, 'children'> & {
		placement?: 'inside' | 'around';
		show?: boolean;
		hillshade?: boolean;
		onmapready?: (map: MapLibreMap) => void;
		onerror?: (event: MapErrorEvent) => void;
	};

	let {
		placement = 'inside',
		show = true,
		hillshade = true,
		onmapready,
		onerror,
		...contour
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

{#snippet sources({ demUrl, contourUrl }: { demUrl: string; contourUrl: string })}
	{#if hillshade}
		<RasterDEMSource
			id="dem"
			tiles={[demUrl]}
			encoding={contour.encoding ?? 'terrarium'}
			maxzoom={contour.maxzoom}
		>
			<HillshadeLayer id="hillshade" />
		</RasterDEMSource>
	{/if}
	<VectorSource id="contours" tiles={[contourUrl]} maxzoom={4}>
		<LineLayer id="contour-lines" sourceLayer={contour.contourLayer ?? 'contours'} />
	</VectorSource>
{/snippet}

{#snippet stack(content?: { demUrl: string; contourUrl: string })}
	<MapLibre
		mapStyle={emptyStyle}
		center={[0, 0]}
		zoom={2}
		bind:map
		bind:ready
		{onerror}
		style="width: 200px; height: 200px"
	>
		{#if content}
			{@render sources(content)}
		{:else if show}
			<ContourProtocol {...contour}>
				{#snippet children(urls)}
					{@render sources(urls)}
				{/snippet}
			</ContourProtocol>
		{/if}
	</MapLibre>
{/snippet}

{#if placement === 'around'}
	{#if show}
		<ContourProtocol {...contour}>
			{#snippet children(urls)}
				{@render stack(urls)}
			{/snippet}
		</ContourProtocol>
	{/if}
{:else}
	{@render stack()}
{/if}
