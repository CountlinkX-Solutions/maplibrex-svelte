<script lang="ts">
	import type { StyleSpecification } from 'maplibre-gl';
	import type { ComponentProps } from 'svelte';
	import type { GeoJSONStoreFeatures } from 'terra-draw';
	import type { TerraDraw } from '#lib/terra-draw/index.js';
	import { MapLibre, NavigationControl } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { BLANK_STYLE, DEMO_STYLE, OSM_STYLE } from './data.js';

	const STYLES: Array<{ name: string; style: StyleSpecification | string }> = [
		{ name: 'Demo tiles', style: DEMO_STYLE },
		{ name: 'OpenStreetMap', style: OSM_STYLE },
		{ name: 'Blank', style: BLANK_STYLE }
	];

	const MODES = ['select', 'point', 'linestring', 'polygon', 'rectangle'];

	// Terra Draw would weigh on every reference page, which loads every demo,
	// so this one fetches it, and makes the modes, when it mounts.
	let loaded = $state<{
		TerraDraw: typeof TerraDraw;
		modes: ComponentProps<typeof TerraDraw>['modes'];
	} | null>(null);

	$effect(() => {
		let live = true;
		Promise.all([import('#lib/terra-draw/index.js'), import('terra-draw')]).then(
			([entry, draw]) => {
				if (!live) return;
				const editable = { feature: { draggable: true, coordinates: { draggable: true } } };
				loaded = {
					TerraDraw: entry.TerraDraw,
					modes: [
						new draw.TerraDrawSelectMode({
							flags: {
								point: { feature: { draggable: true } },
								linestring: editable,
								polygon: editable,
								rectangle: { feature: { draggable: true } }
							}
						}),
						new draw.TerraDrawPointMode(),
						new draw.TerraDrawLineStringMode(),
						new draw.TerraDrawPolygonMode(),
						new draw.TerraDrawRectangleMode()
					]
				};
			}
		);
		return () => {
			live = false;
		};
	});

	let styleIndex = $state(0);
	let mode = $state('polygon');
	let features = $state<GeoJSONStoreFeatures[]>([
		{
			type: 'Feature',
			geometry: {
				type: 'Polygon',
				coordinates: [
					[
						[3.2, 50.3],
						[5.6, 50.3],
						[5.6, 51.4],
						[3.2, 51.4],
						[3.2, 50.3]
					]
				]
			},
			properties: { mode: 'polygon' }
		}
	]);

	const geojson = $derived(JSON.stringify({ type: 'FeatureCollection', features }, null, 2));

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Drawing with Terra Draw, through a style switch"
	caption="Pick a mode and draw: a click adds a point or a corner, and a click on the first corner closes a polygon. In select, drag a drawing or its corners. Then switch the style, even in the middle of a drawing: the drawings, the mode and the drawing in progress stay, and Terra Draw's layers come back above the basemap. Clear empties features, which Terra Draw follows. The basemaps are the MapLibre demo tiles, OpenStreetMap and a blank style."
>
	<MapLibre
		mapStyle={STYLES[styleIndex].style}
		center={[5, 48]}
		zoom={4}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<NavigationControl />

		{#if loaded}
			<loaded.TerraDraw modes={loaded.modes} bind:mode bind:features />
		{/if}
	</MapLibre>

	{#snippet controls()}
		<div class="modes" role="group" aria-label="Mode">
			{#each MODES as name (name)}
				<button type="button" aria-pressed={mode === name} onclick={() => (mode = name)}>
					{name}
				</button>
			{/each}
		</div>
		<button type="button" onclick={() => (styleIndex = (styleIndex + 1) % STYLES.length)}>
			Switch style
		</button>
		<span><strong>style</strong> {STYLES[styleIndex].name}</span>
		<span><strong>drawings</strong> {features.length}</span>
		<button type="button" disabled={features.length === 0} onclick={() => (features = [])}>
			Clear
		</button>
		<details class="geojson">
			<summary>features as GeoJSON</summary>
			<pre>{geojson}</pre>
		</details>
	{/snippet}
</DemoFrame>

<style>
	button {
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--bg-raised);
		color: var(--text);
		font: inherit;
		font-size: 0.85rem;
		padding: 0.3rem 0.7rem;
		cursor: pointer;
	}

	button:hover:not(:disabled) {
		border-color: var(--border-strong);
	}

	button:disabled {
		cursor: default;
		opacity: 0.5;
	}

	.modes {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.modes button[aria-pressed='true'] {
		border-color: var(--accent);
		color: var(--accent);
	}

	.geojson {
		flex-basis: 100%;
	}

	.geojson pre {
		max-height: 12rem;
		overflow: auto;
		margin: 0.5rem 0 0;
		font-size: 0.75rem;
	}
</style>
