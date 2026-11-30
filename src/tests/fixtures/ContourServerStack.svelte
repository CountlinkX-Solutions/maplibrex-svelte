<script lang="ts">
	import type { StyleSpecification } from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import VectorSource from '#lib/components/sources/VectorSource.svelte';
	import { ContourProtocol } from '#lib/contour/index.js';

	/**
	 * A `<ContourProtocol>` around markup and one inside a map, for server
	 * rendering, with a paragraph after both.
	 */

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };
	const url = 'https://dem.test/{z}/{x}/{y}.png';
	const thresholds = { 12: [100, 500] };
</script>

<ContourProtocol {url} maxzoom={12} {thresholds}>
	{#snippet children({ demUrl, contourUrl })}
		<p data-testid="nested">{demUrl} {contourUrl}</p>
	{/snippet}
</ContourProtocol>

<MapLibre mapStyle={emptyStyle} style="height: 300px">
	<ContourProtocol {url} maxzoom={12} {thresholds}>
		{#snippet children({ contourUrl })}
			<VectorSource id="contours" tiles={[contourUrl]} />
		{/snippet}
	</ContourProtocol>
</MapLibre>

<p data-testid="after">after</p>
