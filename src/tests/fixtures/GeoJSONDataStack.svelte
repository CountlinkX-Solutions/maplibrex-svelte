<script lang="ts" module>
	import type { GeoJSONSource as MapLibreGeoJSONSource } from 'maplibre-gl';
	import type { FeatureCollection, Point } from 'geojson';

	export type Places = FeatureCollection<Point>;

	/** What the test drives the fixture's own data with, and reads back. */
	export type DataControls = {
		/** The data as the fixture holds it, proxy included for `$state`. */
		readonly data: Places;
		/** Assigns new data, as an app replaces it. */
		replace(next: Places): void;
		/** The instance from `bind:source`. */
		readonly source: MapLibreGeoJSONSource | null;
	};
</script>

<script lang="ts">
	import type { ErrorEvent, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
	import { untrack } from 'svelte';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import EpochProbe from './EpochProbe.svelte';

	/**
	 * A GeoJSON source `subject` whose data lives in the fixture's own state,
	 * deep (`$state`) or not (`$state.raw`), as an app keeps it, with a circle
	 * layer that loads its tiles and its instance bound. `options` are spread
	 * into the source beside `data`.
	 */
	type Props = {
		initial: Places;
		raw?: boolean;
		options?: { cluster?: boolean; clusterRadius?: number; maxzoom?: number; promoteId?: string };
		mapStyle?: StyleSpecification | string;
		oncontrols?: (controls: DataControls) => void;
		onmapready?: (map: MapLibreMap) => void;
		onerror?: (event: ErrorEvent) => void;
		onepoch?: (epoch: number) => void;
	};

	let {
		initial,
		raw = false,
		options = {},
		mapStyle = { version: 8, sources: {}, layers: [] },
		oncontrols,
		onmapready,
		onerror,
		onepoch = () => {}
	}: Props = $props();

	// Seeded once from the props, as an app seeds its own state.
	const deep = $state(untrack(() => structuredClone(initial)));
	const shallow = $state.raw(untrack(() => structuredClone(initial)));
	let replaced = $state.raw<Places | null>(null);
	const data = $derived(replaced ?? (untrack(() => raw) ? shallow : deep));

	let source = $state<MapLibreGeoJSONSource | null>(null);
	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	untrack(() => oncontrols)?.({
		get data() {
			return data;
		},
		replace(next) {
			replaced = next;
		},
		get source() {
			return source;
		}
	});

	$effect(() => {
		if (ready && map) onmapready?.(map);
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
	<EpochProbe {onepoch} />

	<GeoJSONSource id="subject" {data} {...options} bind:source>
		<CircleLayer id="subject-circles" />
	</GeoJSONSource>
</MapLibre>
