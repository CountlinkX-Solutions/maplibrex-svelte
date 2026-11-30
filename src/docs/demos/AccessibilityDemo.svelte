<script lang="ts">
	import { MapLibre, Marker } from '#lib/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';
	import { WORLD_STYLE } from './data.js';

	type Store = { name: string; at: [number, number] };

	const stores: Store[] = [
		{ name: 'Barcelona store', at: [2.1734, 41.3851] },
		{ name: 'Lyon store', at: [4.8357, 45.764] },
		{ name: 'Milan store', at: [9.19, 45.4642] }
	];

	let selected = $state<string | null>(null);

	const mapState = new DemoMapState();
</script>

<DemoFrame
	map={mapState}
	title="Markers you reach with Tab"
	caption="Tab into the map, where the arrow keys pan it, and on to each store: Enter or Space selects it, as a click does. Each marker has an aria-label, role and tabindex."
>
	<MapLibre
		mapStyle={WORLD_STYLE}
		center={[5.5, 44]}
		zoom={4}
		aria-label="Stores"
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		{#each stores as store (store.name)}
			<Marker
				lngLat={store.at}
				aria-label={store.name}
				role="button"
				tabindex={0}
				onclick={() => (selected = store.name)}
			>
				{#snippet content()}
					<span class="chip" class:selected={selected === store.name}>{store.name}</span>
				{/snippet}
			</Marker>
		{/each}
	</MapLibre>

	{#snippet controls()}
		<span aria-live="polite"><strong>selected</strong> {selected ?? 'none'}</span>
	{/snippet}
</DemoFrame>

<style>
	.chip {
		display: block;
		padding: 0.2rem 0.55rem;
		border-radius: 999px;
		background: #0f766e;
		color: #fff;
		font-size: 0.75rem;
		font-weight: 600;
		white-space: nowrap;
		box-shadow: 0 2px 8px rgb(0 0 0 / 25%);
		cursor: pointer;
	}

	.selected {
		background: #b91c1c;
	}
</style>
