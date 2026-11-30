<script lang="ts">
	import type { FillExtrusionLayerSpecification } from 'maplibre-gl';
	import type { Snippet } from 'svelte';
	import Layer from './Layer.svelte';
	import type { LayerEventProps, LayerHoverProps } from '../../types.js';

	type Props = Omit<FillExtrusionLayerSpecification, 'type' | 'id' | 'source' | 'source-layer'> &
		LayerEventProps &
		LayerHoverProps & {
			/** Unique within the style. Changing it recreates the layer. */
			id: string;
			/** Defaults to the id of the enclosing source component. */
			source?: string;
			/** Required for vector tile sources with more than one layer. */
			sourceLayer?: string;
			/** Insert before this layer id; changing it moves the layer. */
			beforeId?: string;
			/** Sugar over `layout.visibility`. @defaultValue true */
			visible?: boolean;
			children?: Snippet<[{ id: string }]>;
		};

	// Bound through, not spread: a spread does not carry a binding back.
	let { hovered = $bindable(), ...props }: Props = $props();
</script>

<Layer type="fill-extrusion" {...props} bind:hovered />
