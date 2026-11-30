<script lang="ts">
	import type { StyleSpecification } from 'maplibre-gl';
	import { TerraDrawPointMode, TerraDrawPolygonMode } from 'terra-draw';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import { TerraDraw } from '#lib/terra-draw/index.js';

	/** A map with a `<TerraDraw>` in it, given modes and features, for server rendering. */

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };
	const modes = [new TerraDrawPointMode(), new TerraDrawPolygonMode()];
	const features = [
		{
			type: 'Feature' as const,
			geometry: { type: 'Point' as const, coordinates: [10, 10] },
			properties: { mode: 'point' }
		}
	];
</script>

<MapLibre mapStyle={emptyStyle} style="height: 300px">
	<TerraDraw {modes} mode="point" {features} />
</MapLibre>
<p data-testid="after">after</p>
