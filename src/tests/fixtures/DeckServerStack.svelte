<script lang="ts">
	import type { StyleSpecification } from 'maplibre-gl';
	import MapLibre from '#lib/components/MapLibre.svelte';
	import { DeckOverlay } from '#lib/deckgl/index.js';

	/** A map with a `<DeckOverlay>` in it, for server rendering. */

	const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };
</script>

<MapLibre mapStyle={emptyStyle} style="height: 300px">
	<DeckOverlay layers={[]} interleaved />
	<DeckOverlay layers={[]} />
</MapLibre>
<p data-testid="after">after</p>
