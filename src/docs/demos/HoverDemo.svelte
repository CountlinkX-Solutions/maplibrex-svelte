<script lang="ts">
	import {
		FeatureEvents,
		FeatureState,
		FillLayer,
		GeoJSONSource,
		LineLayer,
		MapLibre,
		type MapGeoJSONFeature
	} from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { WORLD_STYLE, grid } from './data.js';

	const cells = grid();

	let hovered = $state<MapGeoJSONFeature | null>(null);
	let selectedId = $state<string | number | null>(null);

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Hover and selection, without the raw map"
	caption="The fill keeps a hover state and a pointer cursor by itself. A click selects the cell under it through FeatureEvents, and a click beside the grid clears the selection, since the features are then an empty list. The selection is a FeatureState beside the hover state on the same feature."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[0, 46]}
		zoom={3}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<GeoJSONSource id="hover-cells" data={cells}>
			{#if selectedId !== null}
				<FeatureState id={selectedId} state={{ selected: true }} />
			{/if}

			<FillLayer
				id="hover-fill"
				paint={{
					'fill-color': [
						'case',
						['boolean', ['feature-state', 'selected'], false],
						'#f59e0b',
						'#0d9488'
					],
					'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.85, 0.3]
				}}
				hoverCursor="pointer"
				manageHoverState
				bind:hovered
			/>
			<LineLayer id="hover-outline" paint={{ 'line-color': '#0d9488', 'line-width': 1 }} />
		</GeoJSONSource>

		<FeatureEvents
			layers={['hover-fill']}
			onclick={({ features }) => (selectedId = features[0]?.id ?? null)}
		/>
	</MapLibre>

	{#snippet controls()}
		<span><strong>hovered</strong> {hovered?.properties.name ?? '—'}</span>
		<span><strong>selected</strong> {selectedId ?? '—'}</span>
	{/snippet}
</DemoFrame>
