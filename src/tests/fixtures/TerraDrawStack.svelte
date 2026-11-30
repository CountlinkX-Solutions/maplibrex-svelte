<script lang="ts">
	import type {
		ErrorEvent as MapErrorEvent,
		Map as MapLibreMap,
		StyleSpecification
	} from 'maplibre-gl';
	import { untrack, type ComponentProps } from 'svelte';
	import type { GeoJSONStoreFeatures, TerraDraw as Draw } from 'terra-draw';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import GeoJSONSource from '#lib/components/sources/GeoJSONSource.svelte';
	import CircleLayer from '#lib/components/layers/CircleLayer.svelte';
	import { TerraDraw } from '#lib/terra-draw/index.js';
	import EpochProbe from './EpochProbe.svelte';

	type DrawProps = ComponentProps<typeof TerraDraw>;
	type Modes = DrawProps['modes'];

	/** What a test changes after mount, without `rerender`, which re-runs every prop-reading effect. */
	export type TerraDrawControls = {
		set(values: {
			show?: boolean;
			late?: boolean;
			modes?: Modes;
			mode?: string;
			features?: GeoJSONStoreFeatures[];
			renderBelowLayerId?: string;
		}): void;
	};

	/**
	 * A 300-pixel map at zoom 2 on [0, 0] with a `<TerraDraw>` and layers of
	 * the library to place its layers against: a GeoJSON source `points` drawn
	 * by two circle layers, `lib-a` then `lib-b` in the markup. `placement` puts
	 * `<TerraDraw>` before or after them in the markup, `show` mounts it, and
	 * `late` mounts a third circle layer `lib-c` after everything. `mode` and
	 * `features` are bound; `oncontrols` hands the setters, and `ondraw`,
	 * `onmode` and `onfeatures` report what the bindings hold.
	 */
	type Props = Omit<DrawProps, 'draw' | 'mode' | 'features' | 'modes' | 'renderBelowLayerId'> & {
		modes: Modes;
		mode?: string;
		features?: GeoJSONStoreFeatures[];
		renderBelowLayerId?: string;
		mapStyle?: StyleSpecification | string;
		placement?: 'before' | 'after';
		show?: boolean;
		late?: boolean;
		onmapready?: (map: MapLibreMap) => void;
		onerror?: (event: MapErrorEvent) => void;
		onepoch?: (epoch: number) => void;
		oncontrols?: (controls: TerraDrawControls) => void;
		ondraw?: (draw: Draw | null) => void;
		onmode?: (mode: string | undefined) => void;
		onfeatures?: (features: GeoJSONStoreFeatures[] | undefined) => void;
	};

	let {
		mapStyle = {
			version: 8,
			sources: {},
			layers: [{ id: 'base', type: 'background', paint: { 'background-color': '#ffffff' } }]
		},
		placement = 'after',
		show: initialShow = true,
		late: initialLate = false,
		modes: initialModes,
		mode: initialMode,
		features: initialFeatures,
		renderBelowLayerId: initialBelow,
		onmapready,
		onerror,
		onepoch = () => {},
		oncontrols,
		ondraw,
		onmode,
		onfeatures,
		...props
	}: Props = $props();

	let show = $state(untrack(() => initialShow));
	let late = $state(untrack(() => initialLate));
	let modes = $state.raw(untrack(() => initialModes));
	let mode = $state(untrack(() => initialMode));
	let features = $state(untrack(() => initialFeatures));
	let renderBelowLayerId = $state(untrack(() => initialBelow));

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);
	let draw = $state.raw<Draw | null>(null);

	untrack(() =>
		oncontrols?.({
			set(values) {
				if ('show' in values) show = values.show!;
				if ('late' in values) late = values.late!;
				if ('modes' in values) modes = values.modes!;
				if ('mode' in values) mode = values.mode;
				if ('features' in values) features = values.features;
				if ('renderBelowLayerId' in values) renderBelowLayerId = values.renderBelowLayerId;
			}
		})
	);

	const points = {
		type: 'FeatureCollection' as const,
		features: [
			{
				type: 'Feature' as const,
				properties: {},
				geometry: { type: 'Point' as const, coordinates: [0, 60] }
			}
		]
	};

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});

	$effect(() => {
		ondraw?.(draw);
	});

	$effect(() => {
		onmode?.(mode);
	});

	$effect(() => {
		// Typed by hand: inferring the snapshot of Terra Draw's GeoJSON types is too deep.
		onfeatures?.($state.snapshot(features as unknown) as GeoJSONStoreFeatures[] | undefined);
	});
</script>

{#snippet terraDraw()}
	{#if show}
		<TerraDraw {...props} {modes} {renderBelowLayerId} bind:mode bind:features bind:draw />
	{/if}
{/snippet}

<MapLibre
	{mapStyle}
	center={[0, 0]}
	zoom={2}
	bind:map
	bind:ready
	{onerror}
	style="width: 300px; height: 300px"
>
	<EpochProbe {onepoch} />

	{#if placement === 'before'}
		{@render terraDraw()}
	{/if}

	<GeoJSONSource id="points" data={points}>
		<CircleLayer id="lib-a" />
		<CircleLayer id="lib-b" />
	</GeoJSONSource>

	{#if placement === 'after'}
		{@render terraDraw()}
	{/if}

	{#if late}
		<CircleLayer id="lib-c" source="points" />
	{/if}
</MapLibre>
