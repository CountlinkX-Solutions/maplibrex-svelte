<script lang="ts">
	import {
		CircleLayer,
		FeatureEvents,
		FeatureState,
		GeoJSONSource,
		MapLibre,
		type MapMouseEvent
	} from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { CITIES, WORLD_STYLE } from './data.js';

	type Corner = MapMouseEvent['point'];

	// The drag in progress, in pixels from the top left corner of the map.
	let box = $state<{ start: Corner; end: Corner } | null>(null);
	let selected = $state<Array<string | number>>([]);
	// The <FeatureEvents> nested in the city layer, for its query.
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
		// The features of the city layer drawn inside the box.
		const features = dots?.query([box.start, event.point]) ?? [];
		// A feature drawn in two tiles is found twice.
		selected = [...new Set(features.flatMap((feature) => feature.id ?? []))];
		box = null;
	}

	const mapState = new DemoMapState();
</script>

<svelte:window onmouseup={() => (box = null)} />

<DemoFrame
	map={mapState}
	title="Box select, without bind:map"
	caption="Hold Shift and drag across the map. The box is an element over the map, drawn from the pixel positions of MapLibre's mouse events, and its release asks the FeatureEvents nested in the city layer for the features inside it, with query: no call to MapLibre. Each selected city is a FeatureState. A drag without Shift pans as usual."
>
	<div class="stage">
		<MapLibre
			mapStyle={WORLD_STYLE}
			center={[8, 48]}
			zoom={3}
			onmousedown={press}
			onmousemove={drag}
			onmouseup={release}
			bind:status={mapState.status}
			bind:error={mapState.error}
			onerror={mapState.onerror}
		>
			<GeoJSONSource id="box-cities" data={CITIES} promoteId="name">
				{#each selected as id (id)}
					<FeatureState {id} state={{ selected: true }} />
				{/each}
				<CircleLayer
					id="box-cities-dots"
					paint={{
						'circle-radius': 6,
						'circle-color': [
							'case',
							['boolean', ['feature-state', 'selected'], false],
							'#f59e0b',
							'#0d9488'
						],
						'circle-stroke-width': 2,
						'circle-stroke-color': '#ffffff'
					}}
				>
					<FeatureEvents bind:this={dots} />
				</CircleLayer>
			</GeoJSONSource>
		</MapLibre>

		{#if box}
			<div
				class="box"
				style:left="{Math.min(box.start.x, box.end.x)}px"
				style:top="{Math.min(box.start.y, box.end.y)}px"
				style:width="{Math.abs(box.end.x - box.start.x)}px"
				style:height="{Math.abs(box.end.y - box.start.y)}px"
			></div>
		{/if}
	</div>

	{#snippet controls()}
		<span><strong>selected</strong> {selected.length > 0 ? selected.join(', ') : '—'}</span>
		<button type="button" disabled={selected.length === 0} onclick={() => (selected = [])}>
			Clear
		</button>
	{/snippet}
</DemoFrame>

<style>
	.stage {
		position: relative;
		height: 100%;
	}

	.box {
		position: absolute;
		border: 1px solid #0d9488;
		background: rgb(13 148 136 / 18%);
		pointer-events: none;
	}
</style>
