<script lang="ts">
	import { LogoControl as MapLibreLogoControl } from 'maplibre-gl';
	import type { ControlPosition, LogoControlOptions } from 'maplibre-gl';
	import Control from './Control.svelte';

	type Props = LogoControlOptions & {
		/**
		 * Unset, the corner MapLibre gives this control.
		 * @defaultValue 'bottom-left'
		 */
		position?: ControlPosition;
		/** Read-only binding to the underlying control, for imperative calls. */
		control?: MapLibreLogoControl | null;
	};

	let { position, control = $bindable(null), ...options }: Props = $props();
</script>

<Control
	factory={(resolved: LogoControlOptions) => new MapLibreLogoControl(resolved)}
	{options}
	{position}
	bind:control
/>
