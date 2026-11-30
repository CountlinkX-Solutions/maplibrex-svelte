<script lang="ts">
	import type {
		ErrorEvent,
		Map as MapLibreMap,
		MapGeoJSONFeature,
		StyleSpecification
	} from 'maplibre-gl';
	import { untrack, type ComponentProps } from 'svelte';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import FillLayer from '#lib/components/layers/FillLayer.svelte';
	import LineLayer from '#lib/components/layers/LineLayer.svelte';
	import FeatureEvents from '#lib/components/data/FeatureEvents.svelte';
	import FeatureState from '#lib/components/data/FeatureState.svelte';
	import EpochProbe from './EpochProbe.svelte';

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
	 *
	 * `cellsLine` mounts `cells-line`, 8 pixels wide, on the outlines of
	 * `cells`. `selected` keeps `{ selected: true }` on that feature of
	 * `cells` through a `<FeatureState>`. `withIds: false` takes the ids off
	 * the features of `cells`, and `buffer` is passed to its source, whose
	 * change recreates it.
	 *
	 * `cells-fill` is always bound with `bind:hovered`, to a variable that
	 * starts as `hoveredStart`; `onhovered` is called with each value it takes.
	 *
	 * `oninstance` receives the `outer` and `nested` components through
	 * `bind:this`, for the functions they export.
	 */
	type EventsProps = ComponentProps<typeof FeatureEvents>;
	type LayerProps = Partial<ComponentProps<typeof FillLayer>>;
	type LineProps = Partial<ComponentProps<typeof LineLayer>>;

	type Props = {
		mapStyle?: StyleSpecification | string;
		outer?: EventsProps | null;
		moreEvents?: EventsProps | null;
		nested?: EventsProps | null;
		cells?: LayerProps;
		overlay?: LayerProps;
		cellsLine?: LineProps | null;
		showCells?: boolean;
		showOverlay?: boolean;
		selected?: number | null;
		withIds?: boolean;
		buffer?: number;
		hoveredStart?: MapGeoJSONFeature | null;
		onhovered?: (feature: MapGeoJSONFeature | null | undefined) => void;
		onepoch?: (epoch: number) => void;
		onerror?: (event: ErrorEvent) => void;
		onmapready?: (map: MapLibreMap) => void;
		oninstance?: (which: 'outer' | 'nested', events: FeatureEvents) => void;
	};

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	let {
		mapStyle = emptyStyle,
		outer = null,
		moreEvents = null,
		nested = null,
		cells: cellsProps = {},
		overlay: overlayProps = {},
		cellsLine = null,
		showCells = true,
		showOverlay = true,
		selected = null,
		withIds = true,
		buffer,
		hoveredStart,
		onhovered,
		onepoch,
		onerror,
		onmapready,
		oninstance
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);
	let outerEvents = $state<FeatureEvents>();
	let nestedEvents = $state<FeatureEvents>();

	$effect(() => {
		if (outerEvents) oninstance?.('outer', outerEvents);
	});

	$effect(() => {
		if (nestedEvents) oninstance?.('nested', nestedEvents);
	});
	let hovered = $state<MapGeoJSONFeature | null | undefined>(untrack(() => hoveredStart));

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

	const cellFeatures = [square(1, -40, -10, -20, 20), square(2, -10, 20, -20, 20)];
	const cells = $derived({
		type: 'FeatureCollection' as const,
		features: withIds
			? cellFeatures
			: cellFeatures.map((feature) => ({ ...feature, id: undefined }))
	});
	const overlay = {
		type: 'FeatureCollection' as const,
		features: [square(7, 0, 40, -10, 10)]
	};

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});

	$effect(() => {
		onhovered?.(hovered);
	});
</script>

<MapLibre
	{mapStyle}
	center={[0, 0]}
	zoom={1}
	bind:map
	bind:ready
	{onerror}
	style="width: 320px; height: 240px"
>
	{#if onepoch}
		<EpochProbe {onepoch} />
	{/if}

	<GeoJSONSource id="cells" data={cells} {...buffer === undefined ? {} : { buffer }}>
		{#if selected !== null}
			<FeatureState id={selected} state={{ selected: true }} />
		{/if}
		{#if showCells}
			<FillLayer id="cells-fill" paint={{ 'fill-color': '#0d9488' }} {...cellsProps} bind:hovered />
		{/if}
		{#if cellsLine}
			<LineLayer id="cells-line" paint={{ 'line-width': 8 }} {...cellsLine} />
		{/if}
	</GeoJSONSource>

	<GeoJSONSource id="overlay" data={overlay}>
		{#if showOverlay}
			<FillLayer id="overlay-fill" paint={{ 'fill-color': '#f59e0b' }} {...overlayProps}>
				{#if nested}
					<FeatureEvents {...nested} bind:this={nestedEvents} />
				{/if}
			</FillLayer>
		{/if}
	</GeoJSONSource>

	{#if outer}
		<FeatureEvents {...outer} bind:this={outerEvents} />
	{/if}
	{#if moreEvents}
		<FeatureEvents {...moreEvents} />
	{/if}
</MapLibre>
