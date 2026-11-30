<script lang="ts">
	import type {
		ErrorEvent,
		GeolocateControl as MapLibreGeolocateControl,
		Map as MapLibreMap,
		MapLibreEvent,
		StyleSpecification
	} from 'maplibre-gl';
	import type { ComponentProps } from 'svelte';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import GeolocateControl from '#lib/components/controls/GeolocateControl.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import ImageSource from '#lib/components/sources/ImageSource.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';
	import FillExtrusionLayer from '#lib/components/layers/FillExtrusionLayer.svelte';
	import FillLayer from '#lib/components/layers/FillLayer.svelte';
	import LineLayer from '#lib/components/layers/LineLayer.svelte';
	import RasterLayer from '#lib/components/layers/RasterLayer.svelte';
	import SymbolLayer from '#lib/components/layers/SymbolLayer.svelte';
	import GlobalState from '#lib/components/style/GlobalState.svelte';

	/**
	 * One map for what MapLibre added between 6.6 and 6.20 that reaches the app
	 * through existing components. A GeoJSON source `shapes` with a point, a
	 * line and a polygon, whose `opacity` property is 0.6, carries one layer of
	 * each kind, given by `circle`, `line`, `fill`, `extrusion` and `symbol`,
	 * and an image source `picture` the `raster` layer. `globalState` mounts a `<GlobalState>`, `geolocate` a
	 * `<GeolocateControl>` bound to `oncontrol`. `onrender` is the map's
	 * `render` event, listened to from before the map has loaded.
	 */
	type Props = {
		mapStyle?: StyleSpecification;
		options?: ComponentProps<typeof MapLibre>['options'];
		circle?: Partial<ComponentProps<typeof CircleLayer>>;
		line?: Partial<ComponentProps<typeof LineLayer>>;
		fill?: Partial<ComponentProps<typeof FillLayer>>;
		extrusion?: Partial<ComponentProps<typeof FillExtrusionLayer>>;
		symbol?: Partial<ComponentProps<typeof SymbolLayer>>;
		raster?: Partial<ComponentProps<typeof RasterLayer>>;
		pictureUrl?: string;
		globalState?: Record<string, unknown>;
		geolocate?: Partial<ComponentProps<typeof GeolocateControl>>;
		onerror?: (event: ErrorEvent) => void;
		onrender?: (event: MapLibreEvent) => void;
		onmapready?: (map: MapLibreMap) => void;
		oncontrol?: (control: MapLibreGeolocateControl | null) => void;
	};

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	let {
		mapStyle = emptyStyle,
		options,
		circle,
		line,
		fill,
		extrusion,
		symbol,
		raster,
		pictureUrl,
		globalState,
		geolocate,
		onerror,
		onrender,
		onmapready,
		oncontrol
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);
	let control = $state<MapLibreGeolocateControl | null>(null);

	const shapes = {
		type: 'FeatureCollection' as const,
		features: [
			{
				type: 'Feature' as const,
				properties: { name: 'point' },
				geometry: { type: 'Point' as const, coordinates: [0, 0] }
			},
			{
				type: 'Feature' as const,
				properties: {},
				geometry: {
					type: 'LineString' as const,
					coordinates: [
						[-20, -10],
						[20, 10]
					]
				}
			},
			{
				type: 'Feature' as const,
				properties: { opacity: 0.6 },
				geometry: {
					type: 'Polygon' as const,
					coordinates: [
						[
							[-10, -10],
							[10, -10],
							[10, 10],
							[-10, 10],
							[-10, -10]
						]
					]
				}
			}
		]
	};

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});

	$effect(() => {
		oncontrol?.(control);
	});
</script>

<MapLibre
	{mapStyle}
	{options}
	center={[0, 0]}
	zoom={2}
	bind:map
	bind:ready
	{onerror}
	{onrender}
	style="width: 320px; height: 240px"
>
	{#if globalState}
		<GlobalState {...globalState} />
	{/if}

	<GeoJSONSource id="shapes" data={shapes}>
		{#if fill}
			<FillLayer id="shapes-fill" {...fill} />
		{/if}
		{#if extrusion}
			<FillExtrusionLayer id="shapes-extrusion" {...extrusion} />
		{/if}
		{#if line}
			<LineLayer id="shapes-line" {...line} />
		{/if}
		{#if circle}
			<CircleLayer id="shapes-circle" {...circle} />
		{/if}
		{#if symbol}
			<SymbolLayer id="shapes-symbol" {...symbol} />
		{/if}
	</GeoJSONSource>

	{#if raster && pictureUrl}
		<ImageSource
			id="picture"
			url={pictureUrl}
			coordinates={[
				[-30, 30],
				[30, 30],
				[30, -30],
				[-30, -30]
			]}
		>
			<RasterLayer id="picture-raster" {...raster} />
		</ImageSource>
	{/if}

	{#if geolocate}
		<GeolocateControl {...geolocate} bind:control />
	{/if}
</MapLibre>
