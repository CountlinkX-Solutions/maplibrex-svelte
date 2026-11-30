<script lang="ts" module>
	import type { ComponentProps } from 'svelte';
	import CanvasSource from '#lib/components/sources/CanvasSource.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import ImageSource from '#lib/components/sources/ImageSource.svelte';
	import RasterDEMSource from '#lib/components/sources/RasterDEMSource.svelte';
	import RasterSource from '#lib/components/sources/RasterSource.svelte';
	import VectorSource from '#lib/components/sources/VectorSource.svelte';

	/** The props of a source wrapper, less the id this fixture gives it and the binding. */
	type Without<P> = Omit<P, 'id' | 'source' | 'children'>;

	export type BoundSources = {
		geojson?: Without<ComponentProps<typeof GeoJSONSource>>;
		vector?: Without<ComponentProps<typeof VectorSource>>;
		raster?: Without<ComponentProps<typeof RasterSource>>;
		rasterDem?: Without<ComponentProps<typeof RasterDEMSource>>;
		image?: Without<ComponentProps<typeof ImageSource>>;
		canvas?: Without<ComponentProps<typeof CanvasSource>>;
	};
</script>

<script lang="ts">
	import type {
		CanvasSource as MapLibreCanvasSource,
		ErrorEvent,
		GeoJSONSource as MapLibreGeoJSONSource,
		ImageSource as MapLibreImageSource,
		Map as MapLibreMap,
		RasterDEMTileSource,
		RasterTileSource,
		Source as MapLibreSource,
		StyleSpecification,
		VectorTileSource
	} from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import Source from '#lib/components/sources/Source.svelte';
	import type { AnySourceSpecification } from '#lib/internal/source.js';
	import EpochProbe from './EpochProbe.svelte';

	/**
	 * One source `subject` with its instance bound, from the wrapper whose
	 * props are given (`raw` renders the generic `<Source>`), spread into it as
	 * an app would. Each variable is typed as the wrapper's binding is, so the
	 * types are checked too. `onwrite` receives every value written to the
	 * binding, in order, through a function binding that sees each write
	 * rather than each change.
	 */
	type Props = BoundSources & {
		raw?: AnySourceSpecification;
		/** The source is mounted while this holds. */
		shown?: boolean;
		mapStyle?: StyleSpecification | string;
		onwrite?: (source: MapLibreSource | null) => void;
		onmapready?: (map: MapLibreMap) => void;
		onerror?: (event: ErrorEvent) => void;
		onepoch?: (epoch: number) => void;
	};

	let {
		geojson,
		vector,
		raster,
		rasterDem,
		image,
		canvas,
		raw,
		shown = true,
		mapStyle = { version: 8, sources: {}, layers: [] },
		onwrite,
		onmapready,
		onerror,
		onepoch = () => {}
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	let geojsonSource = $state<MapLibreGeoJSONSource | null>(null);
	let vectorSource = $state<VectorTileSource | null>(null);
	let rasterSource = $state<RasterTileSource | null>(null);
	let rasterDemSource = $state<RasterDEMTileSource | null>(null);
	let imageSource = $state<MapLibreImageSource | null>(null);
	let canvasSource = $state<MapLibreCanvasSource | null>(null);
	let rawSource = $state<MapLibreSource | null>(null);

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});
</script>

<MapLibre
	{mapStyle}
	center={[0, 0]}
	zoom={2}
	bind:map
	bind:ready
	{onerror}
	style="width: 320px; height: 240px"
>
	<EpochProbe {onepoch} />

	{#if shown}
		{#if geojson}
			<GeoJSONSource
				id="subject"
				{...geojson}
				bind:source={
					() => geojsonSource,
					(value) => {
						geojsonSource = value;
						onwrite?.(value);
					}
				}
			/>
		{/if}
		{#if vector}
			<VectorSource
				id="subject"
				{...vector}
				bind:source={
					() => vectorSource,
					(value) => {
						vectorSource = value;
						onwrite?.(value);
					}
				}
			/>
		{/if}
		{#if raster}
			<RasterSource
				id="subject"
				{...raster}
				bind:source={
					() => rasterSource,
					(value) => {
						rasterSource = value;
						onwrite?.(value);
					}
				}
			/>
		{/if}
		{#if rasterDem}
			<RasterDEMSource
				id="subject"
				{...rasterDem}
				bind:source={
					() => rasterDemSource,
					(value) => {
						rasterDemSource = value;
						onwrite?.(value);
					}
				}
			/>
		{/if}
		{#if image}
			<ImageSource
				id="subject"
				{...image}
				bind:source={
					() => imageSource,
					(value) => {
						imageSource = value;
						onwrite?.(value);
					}
				}
			/>
		{/if}
		{#if canvas}
			<CanvasSource
				id="subject"
				{...canvas}
				bind:source={
					() => canvasSource,
					(value) => {
						canvasSource = value;
						onwrite?.(value);
					}
				}
			/>
		{/if}
		{#if raw}
			<Source
				id="subject"
				spec={raw}
				bind:source={
					() => rawSource,
					(value) => {
						rawSource = value;
						onwrite?.(value);
					}
				}
			/>
		{/if}
	{/if}
</MapLibre>
