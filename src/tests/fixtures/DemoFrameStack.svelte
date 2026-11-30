<script lang="ts">
	import type { StyleSpecification } from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import RasterSource from '#lib/components/sources/RasterSource.svelte';
	import RasterLayer from '#lib/components/layers/RasterLayer.svelte';
	import DemoFrame from '../../docs/ui/DemoFrame.svelte';
	import { DemoMapState } from '../../docs/ui/demo-map.svelte.js';

	/**
	 * A docs demo frame around one map wired the way every demo is: `status`,
	 * `error` and `onerror` go to the frame's map state. Optionally a raster
	 * source whose tiles come from `rasterTiles`.
	 */
	type Props = {
		mapStyle: StyleSpecification | string;
		rasterTiles?: string[];
	};

	let { mapStyle, rasterTiles }: Props = $props();

	const mapState = new DemoMapState();
</script>

<DemoFrame title="A demo" map={mapState}>
	<MapLibre
		{mapStyle}
		center={[0, 0]}
		zoom={1}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
		style="width: 320px; height: 240px"
	>
		{#if rasterTiles}
			<RasterSource id="raster" tiles={rasterTiles} tileSize={256}>
				<RasterLayer id="raster-layer" />
			</RasterSource>
		{/if}
	</MapLibre>
</DemoFrame>
