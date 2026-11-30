<script lang="ts">
	import type { ErrorEvent, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
	import type { ComponentProps } from 'svelte';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import FillLayer from '#lib/components/layers/FillLayer.svelte';
	import FeatureEvents from '#lib/components/data/FeatureEvents.svelte';

	/**
	 * Two sources, each drawn by a fill layer, at zoom 1 around [0, 0]:
	 * - `cells-fill` draws `cells`: feature 1 spans longitudes -40 to -10 and
	 *   feature 2 spans -10 to 20, both from latitude -20 to 20;
	 * - `overlay-fill`, written after it and drawn above it, draws `overlay`:
	 *   feature 7 spans longitudes 0 to 40, latitudes -10 to 10.
	 *
	 * `outer` mounts a `<FeatureEvents>` beside the sources, `moreEvents` a
	 * second one, and `nested` one inside `overlay-fill`. (Not `events`, which
	 * the test renderer takes for a Svelte option.) `cells` and `overlay` are
	 * spread on the two layers, which `showCells` and `showOverlay` unmount.
	 */
	type EventsProps = ComponentProps<typeof FeatureEvents>;
	type LayerProps = Partial<ComponentProps<typeof FillLayer>>;

	type Props = {
		outer?: EventsProps | null;
		moreEvents?: EventsProps | null;
		nested?: EventsProps | null;
		cells?: LayerProps;
		overlay?: LayerProps;
		showCells?: boolean;
		showOverlay?: boolean;
		onerror?: (event: ErrorEvent) => void;
		onmapready?: (map: MapLibreMap) => void;
	};

	let {
		outer = null,
		moreEvents = null,
		nested = null,
		cells: cellsProps = {},
		overlay: overlayProps = {},
		showCells = true,
		showOverlay = true,
		onerror,
		onmapready
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	function square(id: number, west: number, east: number, south: number, north: number) {
		return {
			id,
			type: 'Feature' as const,
			properties: { name: `feature ${id}` },
			geometry: {
				type: 'Polygon' as const,
				coordinates: [
					[
						[west, south],
						[east, south],
						[east, north],
						[west, north],
						[west, south]
					]
				]
			}
		};
	}

	const cells = {
		type: 'FeatureCollection' as const,
		features: [square(1, -40, -10, -20, 20), square(2, -10, 20, -20, 20)]
	};
	const overlay = {
		type: 'FeatureCollection' as const,
		features: [square(7, 0, 40, -10, 10)]
	};

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

<MapLibre
	mapStyle={emptyStyle}
	center={[0, 0]}
	zoom={1}
	bind:map
	bind:ready
	{onerror}
	style="width: 320px; height: 240px"
>
	<GeoJSONSource id="cells" data={cells}>
		{#if showCells}
			<FillLayer id="cells-fill" paint={{ 'fill-color': '#0d9488' }} {...cellsProps} />
		{/if}
	</GeoJSONSource>

	<GeoJSONSource id="overlay" data={overlay}>
		{#if showOverlay}
			<FillLayer id="overlay-fill" paint={{ 'fill-color': '#f59e0b' }} {...overlayProps}>
				{#if nested}
					<FeatureEvents {...nested} />
				{/if}
			</FillLayer>
		{/if}
	</GeoJSONSource>

	{#if outer}
		<FeatureEvents {...outer} />
	{/if}
	{#if moreEvents}
		<FeatureEvents {...moreEvents} />
	{/if}
</MapLibre>
