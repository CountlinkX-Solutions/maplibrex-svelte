<script lang="ts">
	import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import AttributionControl from '#lib/components/controls/AttributionControl.svelte';

	type Props = {
		customAttribution?: string | string[];
		customAttributionText?: string | string[];
		/** Given, the style has a GeoJSON source with this `attribution`, drawn by a layer. */
		sourceAttribution?: string;
		onmapready?: (map: MapLibreMap) => void;
	};

	let { customAttribution, customAttributionText, sourceAttribution, onmapready }: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	// MapLibre lists the attribution of a source only while a layer uses it.
	const style = $derived<StyleSpecification>(
		sourceAttribution === undefined
			? { version: 8, sources: {}, layers: [] }
			: {
					version: 8,
					sources: {
						credited: {
							type: 'geojson',
							data: { type: 'FeatureCollection', features: [] },
							attribution: sourceAttribution
						}
					},
					layers: [{ id: 'credited', type: 'circle', source: 'credited' }]
				}
	);

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

<!-- MapLibre's own attribution control is turned off, so the one found is this fixture's. -->
<MapLibre
	mapStyle={style}
	center={[0, 0]}
	zoom={2}
	options={{ attributionControl: false }}
	bind:map
	bind:ready
	style="width: 400px; height: 300px"
>
	<AttributionControl compact={false} {customAttribution} {customAttributionText} />
</MapLibre>
