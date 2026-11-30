<script lang="ts">
	import type { GeoJSONSource as MapLibreGeoJSONSource } from 'maplibre-gl';
	import type { FeatureCollection, Point } from 'geojson';
	import { CircleLayer, GeoJSONSource, MapLibre, updateGeoJSON } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { WORLD_STYLE } from './data.js';

	const COUNT = 12;

	/** Where vehicle `id` is at step `t`: each goes round a loop of its own. */
	function position(id: number, t: number): [number, number] {
		const angle = t / 12 + (id * 2 * Math.PI) / COUNT;
		const radius = 3 + (id % 4) * 2.5;
		return [8 + Math.cos(angle) * radius * 1.4, 47 + Math.sin(angle) * radius];
	}

	// Every feature has an id, which updateData finds features by.
	function vehicles(t: number): FeatureCollection<Point> {
		return {
			type: 'FeatureCollection',
			features: Array.from({ length: COUNT }, (_, index) => ({
				type: 'Feature',
				id: index + 1,
				properties: {},
				geometry: { type: 'Point', coordinates: position(index, t) }
			}))
		};
	}

	let step = 0;
	let data = $state.raw(vehicles(0));
	let source = $state<MapLibreGeoJSONSource | null>(null);
	let mode = $state<'replace' | 'diff'>('replace');
	let running = $state(true);
	let sent = $state(0);

	async function move() {
		step += 1;
		const next = vehicles(step);

		if (mode === 'replace') {
			// A new collection: the library sends it whole, with setData.
			data = next;
		} else {
			// Only the new positions, sent to the map, then applied to data in place.
			await updateGeoJSON(source, data, {
				update: next.features.map((feature) => ({
					id: feature.id as number,
					newGeometry: feature.geometry
				}))
			});
		}
		sent += 1;
	}

	$effect(() => {
		if (!running) return;
		const timer = setInterval(move, 500);
		return () => clearInterval(timer);
	});

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Live data, sent whole or as a diff"
	caption="Twelve points move twice a second. Replace assigns a new collection to data, which the library sends with setData. Diff sends the new positions alone with updateGeoJSON, which calls updateData on the source from bind:source and then applies them to data in place, so a later setData still holds them. No bind:map either way."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[8, 47]}
		zoom={3.6}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<GeoJSONSource id="live-vehicles" {data} bind:source>
			<CircleLayer
				id="live-vehicles-dots"
				paint={{
					'circle-radius': 6,
					'circle-color': '#0d9488',
					'circle-stroke-width': 2,
					'circle-stroke-color': '#ffffff'
				}}
			/>
		</GeoJSONSource>
	</MapLibre>

	{#snippet controls()}
		<label><input type="radio" bind:group={mode} value="replace" /> replace data</label>
		<label><input type="radio" bind:group={mode} value="diff" /> updateData</label>
		<button type="button" onclick={() => (running = !running)}
			>{running ? 'Pause' : 'Resume'}</button
		>
		<span><strong>updates sent</strong> {sent}</span>
	{/snippet}
</DemoFrame>
