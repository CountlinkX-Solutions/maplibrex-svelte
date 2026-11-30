<script lang="ts">
	import { GlobeControl, MapLibre, NavigationControl } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { WORLD_STYLE } from './data.js';

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Mercator and globe, one button"
	caption="Press the globe in the top right. The same style and the same data are reprojected — nothing is reloaded, so the switch is a camera change rather than a new map."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[10, 30]}
		zoom={1.4}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<NavigationControl />
		<GlobeControl position="top-right" />
	</MapLibre>

	{#snippet controls()}
		<span>for the same thing as a prop, see <code>&lt;Projection&gt;</code></span>
	{/snippet}
</DemoFrame>
