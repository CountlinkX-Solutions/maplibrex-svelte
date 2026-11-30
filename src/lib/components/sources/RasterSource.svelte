<script lang="ts">
	import type { RasterSourceSpecification, RasterTileSource } from 'maplibre-gl';
	import type { Snippet } from 'svelte';
	import Source from './Source.svelte';

	type Props = Omit<RasterSourceSpecification, 'type'> & {
		/** Unique within the style. Changing it recreates the source. */
		id: string;
		/** Layers nested here inherit this source id automatically. */
		children?: Snippet<[{ id: string }]>;
		/**
		 * Read-only binding to MapLibre's `RasterTileSource`, for the calls this
		 * component does not cover. `null` until the source is in the style and
		 * whenever it is out of it; a recreate and a style swap make a new one.
		 */
		source?: RasterTileSource | null;
	};

	let { id, children, source = $bindable(null), ...spec }: Props = $props();
</script>

<Source {id} spec={{ type: 'raster', ...spec }} {children} bind:source />
