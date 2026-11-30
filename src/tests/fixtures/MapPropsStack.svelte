<script lang="ts" module>
	import type { LngLatLike } from 'maplibre-gl';

	export type BoundCamera = {
		center?: LngLatLike;
		zoom?: number;
		bearing?: number;
		pitch?: number;
	};
</script>

<script lang="ts">
	import type { ErrorEvent, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
	import { untrack, type ComponentProps } from 'svelte';
	import MapLibre from '#lib/components/MapLibre.svelte';

	type MapProps = ComponentProps<typeof MapLibre>;

	/**
	 * A map with a two-way camera, seeded from `initial`, that takes the props
	 * of `<MapLibre>` that limit the camera and the gesture handlers from
	 * `constraints`, spread, so a test unsets one by leaving it out, plus
	 * `interactions` and `options`. `oncamera` is called with the bound camera
	 * whenever it changes.
	 */
	type Props = {
		initial: BoundCamera;
		constraints?: Partial<
			Pick<
				MapProps,
				'minZoom' | 'maxZoom' | 'minPitch' | 'maxPitch' | 'maxBounds' | 'renderWorldCopies'
			>
		>;
		interactions?: MapProps['interactions'];
		options?: MapProps['options'];
		cameraMode?: MapProps['cameraMode'];
		onerror?: (event: ErrorEvent) => void;
		onmapready?: (map: MapLibreMap) => void;
		oncamera?: (camera: BoundCamera) => void;
	};

	let {
		initial,
		constraints = {},
		interactions,
		options,
		cameraMode = 'jump',
		onerror,
		onmapready,
		oncamera
	}: Props = $props();

	const seed = untrack(() => initial);
	let center = $state(seed.center);
	let zoom = $state(seed.zoom);
	let bearing = $state(seed.bearing);
	let pitch = $state(seed.pitch);

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});

	$effect(() => {
		oncamera?.({ center, zoom, bearing, pitch });
	});
</script>

<MapLibre
	mapStyle={emptyStyle}
	bind:center
	bind:zoom
	bind:bearing
	bind:pitch
	{...constraints}
	{interactions}
	{options}
	{cameraMode}
	{onerror}
	bind:map
	bind:ready
	style="width: 320px; height: 240px"
/>
