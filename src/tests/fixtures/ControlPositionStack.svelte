<script lang="ts" module>
	export type PlacedControl =
		'scale' | 'logo' | 'attribution' | 'navigation' | 'generic' | 'custom';
</script>

<script lang="ts">
	import type {
		ControlPosition,
		IControl,
		Map as MapLibreMap,
		StyleSpecification
	} from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import AttributionControl from '#lib/components/controls/AttributionControl.svelte';
	import Control from '#lib/components/controls/Control.svelte';
	import CustomControl from '#lib/components/controls/CustomControl.svelte';
	import LogoControl from '#lib/components/controls/LogoControl.svelte';
	import NavigationControl from '#lib/components/controls/NavigationControl.svelte';
	import ScaleControl from '#lib/components/controls/ScaleControl.svelte';

	type Props = {
		/** The `position` of each control; one left out is not passed at all. */
		positions?: Partial<Record<PlacedControl, ControlPosition>>;
		onmapready?: (map: MapLibreMap) => void;
	};

	let { positions = {}, onmapready }: Props = $props();

	let map = $state<MapLibreMap | null>(null);
	let ready = $state(false);

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

	$effect(() => {
		if (ready && map) onmapready?.(map);
	});

	/** A third-party control that names a corner of its own, as some of MapLibre's do. */
	class CornerControl implements IControl {
		#element: HTMLElement | null = null;

		onAdd() {
			this.#element = document.createElement('div');
			this.#element.className = 'maplibregl-ctrl corner-control';
			return this.#element;
		}

		onRemove() {
			this.#element?.remove();
			this.#element = null;
		}

		getDefaultPosition(): ControlPosition {
			return 'bottom-left';
		}
	}
</script>

<!-- MapLibre's own attribution control is turned off, so the one found is this fixture's. -->
<MapLibre
	mapStyle={emptyStyle}
	center={[0, 0]}
	zoom={2}
	options={{ attributionControl: false }}
	bind:map
	bind:ready
	style="width: 400px; height: 300px"
>
	<ScaleControl position={positions.scale} />
	<LogoControl position={positions.logo} />
	<AttributionControl position={positions.attribution} customAttribution="Fixture data" />
	<NavigationControl position={positions.navigation} />
	<Control factory={() => new CornerControl()} options={undefined} position={positions.generic} />
	<CustomControl position={positions.custom}>
		<span data-testid="custom-control">Custom</span>
	</CustomControl>
</MapLibre>
