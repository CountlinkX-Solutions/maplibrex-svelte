<script lang="ts">
	import type { AddProtocolAction } from 'maplibre-gl';
	import { getReporter } from '../../context.js';
	import { claimProtocol } from '../../internal/protocols.js';

	type Props = {
		/** The scheme to claim, without `://` — for example `pmtiles`. */
		name: string;
		/**
		 * Serves every request for the scheme. Instances that claim one name
		 * with the same handler share it; a different handler waits until no
		 * instance holds the one registered first, and is reported once.
		 */
		handler: AddProtocolAction;
	};

	let { name, handler }: Props = $props();

	// Inside <MapLibre>, to the map's onerror; above it, to the console.
	const report = getReporter();

	// Protocols are global to MapLibre, not scoped to one map, so this component
	// needs no map context. Ordering does matter: register the protocol BEFORE the
	// map that requests those URLs, by placing this component above <MapLibre>.
	// The scheme stays registered until the last instance claiming it unmounts.
	$effect(() => {
		const claim = claimProtocol(name, handler, report);
		return () => claim.release();
	});
</script>
