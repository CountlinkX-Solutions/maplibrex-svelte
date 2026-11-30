<script lang="ts">
	import type {
		GeoJSONSource as MapLibreGeoJSONSource,
		GeoJSONSourceSpecification
	} from 'maplibre-gl';
	import type { Snippet } from 'svelte';
	import Source from './Source.svelte';

	type Props = Omit<GeoJSONSourceSpecification, 'type'> & {
		/**
		 * Inline GeoJSON or a URL. Compared by reference, never walked: replace it
		 * to update the map, which calls `setData` even when the new value is
		 * equal. A mutation in place, including on a `$state` object, keeps the
		 * reference and does not reach the map. To send a diff instead, use
		 * `updateGeoJSON(source, data, diff)` with the instance from
		 * `bind:source`: it calls `updateData`, and once that has resolved
		 * applies the change to this value in place, so that it is still there
		 * when the source is added again after a recreate or a style swap.
		 */
		data: GeoJSONSourceSpecification['data'];
		/** Unique within the style. Changing it recreates the source. */
		id: string;
		/** Layers nested here inherit this source id automatically. */
		children?: Snippet<[{ id: string }]>;
		/**
		 * Read-only binding to MapLibre's `GeoJSONSource`, for the calls this
		 * component does not cover. `null` until the source is in the style and
		 * whenever it is out of it; a recreate and a style swap make a new one.
		 */
		source?: MapLibreGeoJSONSource | null;
	};

	let { id, children, source = $bindable(null), ...spec }: Props = $props();
</script>

<Source {id} spec={{ type: 'geojson', ...spec }} {children} bind:source />
