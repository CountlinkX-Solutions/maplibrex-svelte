<script lang="ts" module>
	import type { Map as MapLibreMap } from 'maplibre-gl';
	import type { ComponentProps } from 'svelte';
	import FitBounds from '#lib/components/FitBounds.svelte';
	import type { Camera } from './CameraStack.svelte';

	export type FitProps = ComponentProps<typeof FitBounds>;

	/** What the test drives the fixture's own camera state with, and reads back. */
	export type FitControls = {
		set(next: Camera): void;
		readonly values: Camera;
	};
</script>

<script lang="ts">
	import type {
		LngLatBoundsLike,
		MapOptions,
		PaddingOptions,
		StyleSpecification
	} from 'maplibre-gl';
	import { untrack } from 'svelte';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import type { CameraMode, LngLatBoundsTuple } from '#lib/types.js';

	/**
	 * A map whose camera props come from the fixture's own state, bound
	 * (`twoWay`) or passed one way, with `bounds` for the map's creation and,
	 * when `fit` is given, a `<FitBounds>` with those props inside it. The
	 * map is inside a wrapper that `hidden` takes out of the layout, as a
	 * closed tab does. `onmap` receives the map as soon as it exists, before
	 * it has loaded, and `onvisiblebounds` every value `visibleBounds` takes,
	 * once per update, starting with `null`.
	 */
	type Props = {
		initial?: Camera;
		twoWay?: boolean;
		bounds?: LngLatBoundsLike;
		mapStyle?: StyleSpecification | string;
		fit?: FitProps;
		cameraMode?: CameraMode;
		padding?: PaddingOptions;
		options?: Partial<Omit<MapOptions, 'container' | 'style'>>;
		width?: number;
		height?: number;
		hidden?: boolean;
		oncontrols?: (controls: FitControls) => void;
		onmap?: (map: MapLibreMap) => void;
		onvisiblebounds?: (bounds: LngLatBoundsTuple | null) => void;
	};

	let {
		initial = {},
		twoWay = true,
		bounds,
		mapStyle = { version: 8, sources: {}, layers: [] },
		fit,
		cameraMode,
		padding,
		options,
		width = 320,
		height = 240,
		hidden = false,
		oncontrols,
		onmap,
		onvisiblebounds
	}: Props = $props();

	// Seeded once from the props, as an app seeds its own state.
	const seed = untrack(() => initial);
	let center = $state(seed.center);
	let zoom = $state(seed.zoom);
	let bearing = $state(seed.bearing);
	let pitch = $state(seed.pitch);

	// Seeded once too. `<MapLibre>` sets the map's padding again whenever the
	// prop is read again, also to an equal value, which stops a camera move in
	// flight, and every rerender of this fixture reads every prop again.
	const mapPadding = untrack(() => padding);

	let map = $state<MapLibreMap | null>(null);
	let visibleBounds = $state<LngLatBoundsTuple | null>(null);

	untrack(() => oncontrols)?.({
		set(next) {
			if ('center' in next) center = next.center;
			if ('zoom' in next) zoom = next.zoom;
			if ('bearing' in next) bearing = next.bearing;
			if ('pitch' in next) pitch = next.pitch;
		},
		get values() {
			return { center, zoom, bearing, pitch };
		}
	});

	$effect(() => {
		if (map) untrack(() => onmap)?.(map);
	});

	$effect(() => {
		const value = $state.snapshot(visibleBounds);
		untrack(() => onvisiblebounds)?.(value);
	});
</script>

<div style:display={hidden ? 'none' : undefined}>
	{#if twoWay}
		<MapLibre
			{mapStyle}
			bind:center
			bind:zoom
			bind:bearing
			bind:pitch
			{bounds}
			{cameraMode}
			padding={mapPadding}
			{options}
			bind:map
			bind:visibleBounds
			style="width: {width}px; height: {height}px"
		>
			{#if fit}
				<FitBounds {...fit} />
			{/if}
		</MapLibre>
	{:else}
		<MapLibre
			{mapStyle}
			{center}
			{zoom}
			{bearing}
			{pitch}
			{bounds}
			{cameraMode}
			padding={mapPadding}
			{options}
			bind:map
			bind:visibleBounds
			style="width: {width}px; height: {height}px"
		>
			{#if fit}
				<FitBounds {...fit} />
			{/if}
		</MapLibre>
	{/if}
</div>
