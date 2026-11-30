<script lang="ts">
	import type {
		ErrorEvent as MapErrorEvent,
		Map as MapLibreMap,
		StyleSpecification
	} from 'maplibre-gl';
	import type { PMTiles } from 'pmtiles';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import RasterSource from '#lib/components/sources/RasterSource.svelte';
	import RasterLayer from '#lib/components/layers/RasterLayer.svelte';
	import { PMTilesProtocol } from '#lib/pmtiles/index.js';

	/**
	 * A map with a raster source reading `url`, drawn by a layer so that its
	 * tiles are requested, and a `<PMTilesProtocol>` given `archives`, which
	 * `placement` puts above the map, around it, after it, around the source
	 * inside it, or after the source inside it. `showContent` mounts the
	 * source, and the protocol component when it is inside the map, in one
	 * update. With `inStyle`, the style names the source and its layer itself,
	 * in place of the source component.
	 */
	type Props = {
		placement: 'above' | 'around' | 'nested' | 'after' | 'below';
		url: string;
		archives?: PMTiles[];
		showContent?: boolean;
		inStyle?: boolean;
		onmapready?: (map: MapLibreMap) => void;
		onerror?: (event: MapErrorEvent) => void;
	};

	let {
		placement,
		url,
		archives,
		showContent = true,
		inStyle = false,
		onmapready,
		onerror
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const style = $derived<StyleSpecification>({
		version: 8,
		sources: inStyle ? { archive: { type: 'raster', url } } : {},
		layers: inStyle ? [{ id: 'archive', type: 'raster', source: 'archive' }] : []
	});

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

{#snippet source()}
	{#if !inStyle}
		<RasterSource id="archive" {url}>
			<RasterLayer id="archive" />
		</RasterSource>
	{/if}
{/snippet}

{#snippet stack()}
	<MapLibre
		mapStyle={style}
		center={[0, 0]}
		zoom={0}
		bind:map
		bind:ready
		{onerror}
		style="width: 200px; height: 200px"
	>
		{#if showContent}
			{#if placement === 'nested'}
				<PMTilesProtocol {archives}>{@render source()}</PMTilesProtocol>
			{:else if placement === 'after'}
				{@render source()}
				<PMTilesProtocol {archives} />
			{:else}
				{@render source()}
			{/if}
		{/if}
	</MapLibre>
{/snippet}

{#if placement === 'above'}
	<PMTilesProtocol {archives} />
	{@render stack()}
{:else if placement === 'around'}
	<PMTilesProtocol {archives}>{@render stack()}</PMTilesProtocol>
{:else if placement === 'below'}
	{@render stack()}
	<PMTilesProtocol {archives} />
{:else}
	{@render stack()}
{/if}
