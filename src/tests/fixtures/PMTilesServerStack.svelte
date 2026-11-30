<script lang="ts">
	import type { StyleSpecification } from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import RasterSource from '#lib/components/sources/RasterSource.svelte';
	import { PMTilesProtocol } from '#lib/pmtiles/index.js';

	/** A map and a paragraph nested in `<PMTilesProtocol>`, for server rendering. */

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };
</script>

<PMTilesProtocol>
	<MapLibre mapStyle={emptyStyle} style="height: 300px">
		<RasterSource id="archive" url="pmtiles://archive" />
	</MapLibre>
	<p data-testid="nested">nested</p>
</PMTilesProtocol>
