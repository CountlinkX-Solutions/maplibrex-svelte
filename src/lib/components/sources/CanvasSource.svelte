<script lang="ts">
	import type {
		CanvasSource as MapLibreCanvasSource,
		CanvasSourceSpecification
	} from 'maplibre-gl';
	import type { Snippet } from 'svelte';
	import Source from './Source.svelte';

	type Props = Omit<CanvasSourceSpecification, 'type'> & {
		/** Unique within the style. Changing it recreates the source. */
		id: string;
		/** Layers nested here inherit this source id automatically. */
		children?: Snippet<[{ id: string }]>;
		/**
		 * Read-only binding to MapLibre's `CanvasSource`, for the calls this
		 * component does not cover. `null` until the source is in the style and
		 * whenever it is out of it; a recreate and a style swap make a new one.
		 */
		source?: MapLibreCanvasSource | null;
	};

	let { id, children, source = $bindable(null), ...spec }: Props = $props();
</script>

<Source {id} spec={{ type: 'canvas', ...spec }} {children} bind:source />
