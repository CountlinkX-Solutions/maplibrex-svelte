<script lang="ts">
	import type {
		ErrorEvent,
		Map as MapLibreMap,
		MapMouseEvent,
		StyleSpecification
	} from 'maplibre-gl';
	import type { FeatureCollection, Point } from 'geojson';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import FeatureEvents from '#lib/components/data/FeatureEvents.svelte';
	import FeatureState from '#lib/components/data/FeatureState.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';

	/**
	 * The box-select recipe of the docs, as an app writes it: a drag with
	 * Shift held draws a box over the map, and its release selects the
	 * features drawn inside, marked with feature state. No call to MapLibre:
	 * the box query goes through the `<FeatureEvents>` nested in the layer.
	 * `onselect` receives the ids selected; `onmap` the map once it has
	 * loaded, for the test to drag on, which the recipe does not use.
	 */
	type Props = {
		data: FeatureCollection<Point, { name: string }>;
		onselect?: (ids: Array<string | number>) => void;
		onmap?: (map: MapLibreMap) => void;
		onerror?: (event: ErrorEvent) => void;
	};

	let { data, onselect, onmap, onerror }: Props = $props();

	const style: StyleSpecification = { version: 8, sources: {}, layers: [] };

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	// The recipe, from here to the end of the markup.
	type Corner = MapMouseEvent['point'];

	let box = $state<{ start: Corner; end: Corner } | null>(null);
	let selected = $state<Array<string | number>>([]);
	let dots = $state<FeatureEvents>();

	function press(event: MapMouseEvent) {
		if (!event.originalEvent.shiftKey) return;
		// Keeps this drag from MapLibre: no pan, and no zoom to a box of its own.
		event.preventDefault();
		box = { start: event.point, end: event.point };
	}

	function drag(event: MapMouseEvent) {
		if (box) box = { ...box, end: event.point };
	}

	function release(event: MapMouseEvent) {
		if (!box) return;
		const features = dots?.query([box.start, event.point]) ?? [];
		selected = [...new Set(features.flatMap((feature) => feature.id ?? []))];
		box = null;
		onselect?.(selected);
	}

	$effect(() => {
		if (ready && map) onmap?.(map);
	});
</script>

<svelte:window onmouseup={() => (box = null)} />

<div class="stage">
	<MapLibre
		mapStyle={style}
		center={[0, 0]}
		zoom={2}
		bind:map
		bind:ready
		{onerror}
		onmousedown={press}
		onmousemove={drag}
		onmouseup={release}
	>
		<GeoJSONSource id="places" {data} promoteId="name">
			{#each selected as id (id)}
				<FeatureState {id} state={{ selected: true }} />
			{/each}
			<CircleLayer id="places-dots" paint={{ 'circle-radius': 6 }}>
				<FeatureEvents bind:this={dots} />
			</CircleLayer>
		</GeoJSONSource>
	</MapLibre>

	{#if box}
		<div
			class="box"
			data-testid="box"
			style:left="{Math.min(box.start.x, box.end.x)}px"
			style:top="{Math.min(box.start.y, box.end.y)}px"
			style:width="{Math.abs(box.end.x - box.start.x)}px"
			style:height="{Math.abs(box.end.y - box.start.y)}px"
		></div>
	{/if}
</div>

<style>
	.stage {
		position: relative;
		width: 320px;
		height: 240px;
	}

	.box {
		position: absolute;
		border: 1px solid #0d9488;
		pointer-events: none;
	}
</style>
