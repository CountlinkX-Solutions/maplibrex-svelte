<script lang="ts">
	import type { MapLibreOverlay } from '@deck.gl/maplibre';
	import type {
		ErrorEvent as MapErrorEvent,
		Map as MapLibreMap,
		StyleSpecification
	} from 'maplibre-gl';
	import type { ComponentProps } from 'svelte';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';
	import { DeckOverlay } from '#lib/deckgl/index.js';
	import EpochProbe from './EpochProbe.svelte';

	type OverlayProps = Omit<ComponentProps<typeof DeckOverlay>, 'overlay'>;

	/**
	 * A 200-pixel map at zoom 2 on [0, 0] with a `<DeckOverlay>` given the
	 * props of its own, and layers of the library to place deck layers
	 * against: a GeoJSON source `points` drawn by two circle layers, `lib-a`
	 * then `lib-b` in the markup. `placement` puts the overlay before or after
	 * them in the markup, `show` mounts it, `late` mounts a third circle layer
	 * `lib-c` after the others, and `second` mounts another overlay with the
	 * props it holds. `onoverlay` reports the overlay `bind:overlay` holds.
	 */
	type Props = OverlayProps & {
		mapStyle?: StyleSpecification | string;
		placement?: 'before' | 'after';
		show?: boolean;
		late?: boolean;
		second?: OverlayProps | null;
		onmapready?: (map: MapLibreMap) => void;
		onerror?: (event: MapErrorEvent) => void;
		onepoch?: (epoch: number) => void;
		onoverlay?: (overlay: MapLibreOverlay | null) => void;
	};

	let {
		mapStyle = {
			version: 8,
			sources: {},
			layers: [{ id: 'base', type: 'background', paint: { 'background-color': '#ffffff' } }]
		},
		placement = 'after',
		show = true,
		late = false,
		second = null,
		onmapready,
		onerror,
		onepoch = () => {},
		onoverlay,
		...deck
	}: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);
	let overlay = $state<MapLibreOverlay | null>(null);

	const points = {
		type: 'FeatureCollection' as const,
		features: [
			{
				type: 'Feature' as const,
				properties: {},
				geometry: { type: 'Point' as const, coordinates: [0, 30] }
			}
		]
	};

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});

	$effect(() => {
		onoverlay?.(overlay);
	});
</script>

{#snippet overlays()}
	{#if show}
		<DeckOverlay {...deck} bind:overlay />
	{/if}
	{#if second}
		<DeckOverlay {...second} />
	{/if}
{/snippet}

<MapLibre
	{mapStyle}
	center={[0, 0]}
	zoom={2}
	bind:map
	bind:ready
	{onerror}
	style="width: 200px; height: 200px"
>
	<EpochProbe {onepoch} />

	{#if placement === 'before'}
		{@render overlays()}
	{/if}

	<GeoJSONSource id="points" data={points}>
		<CircleLayer id="lib-a" />
		<CircleLayer id="lib-b" />
		{#if late}
			<CircleLayer id="lib-c" />
		{/if}
	</GeoJSONSource>

	{#if placement === 'after'}
		{@render overlays()}
	{/if}
</MapLibre>
