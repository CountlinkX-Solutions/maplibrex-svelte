<script lang="ts" module>
	let instances = 0;

	/** A name for the layer of an instance, unique on the page. */
	function layerName(): string {
		instances += 1;
		return `maplibrex-feature-markers-${instances}`;
	}
</script>

<script lang="ts">
	import type {
		FilterSpecification,
		GeoJSONFeature,
		GeoJSONSource,
		MapSourceDataEvent,
		PointLike,
		PositionAnchor
	} from 'maplibre-gl';
	import { untrack, type Snippet } from 'svelte';
	import { getMapContext, getReporter, getSourceContext } from '../../context.js';
	import { selectMarkers, type MarkerEntry } from '../../internal/feature-markers.js';
	import type { FeatureMarkerEvent, MarkerCluster } from '../../types.js';
	import Layer from '../layers/Layer.svelte';
	import Marker from './Marker.svelte';

	type Props = {
		/** The content of the marker of a feature that is not a cluster. Unset, those get none. */
		marker?: Snippet<[GeoJSONFeature]>;
		/** The content of the marker of a cluster. Unset, clusters get none. */
		cluster?: Snippet<[GeoJSONFeature, MarkerCluster]>;
		/**
		 * What tells features apart across updates, so that a marker moves with
		 * its feature instead of being built anew. Unset, the feature's `id`,
		 * which the data gives or `promoteId` on the source names. A feature
		 * without one gets no marker, which is reported once through `onerror`.
		 */
		key?: (feature: GeoJSONFeature) => string | number | null | undefined;
		/** Only the features this expression accepts get a marker, as with a layer filter. */
		filter?: FilterSpecification;
		/**
		 * The most markers at a time. With more features in view, those closest
		 * to the centre of the map get one. @defaultValue 500
		 */
		limit?: number;
		/** Which part of each marker sits on its point. @defaultValue 'center' */
		anchor?: PositionAnchor;
		/** Pixel offset of each marker from its anchor. */
		offset?: PointLike;
		/** Classes on every marker element. */
		class?: string;
		/** The accessible name of the marker of a feature or a cluster. */
		label?: (feature: GeoJSONFeature) => string | undefined;
		/** Makes every marker focusable: Enter and Space then call `onclick`, as a click does. */
		tabindex?: number;
		/** A marker was clicked, or activated with Enter or Space. */
		onclick?: (event: FeatureMarkerEvent) => void;
	};

	let {
		marker,
		cluster,
		key,
		filter,
		limit = 500,
		anchor,
		offset,
		class: className,
		label,
		tabindex,
		onclick
	}: Props = $props();

	/** How far outside the map, in pixels, a point still gets a marker. */
	const MARGIN = 50;

	const context = getMapContext();
	const report = getReporter();
	const sourceContext = getSourceContext();
	if (!sourceContext) {
		throw new Error(
			'[maplibrex] <FeatureMarkers> must be rendered inside a source component, such as <GeoJSONSource>.'
		);
	}
	const source = sourceContext;

	// querySourceFeatures reads the tiles MapLibre has loaded, and MapLibre
	// loads the tiles of a source only while a layer that is shown draws it.
	// This one is shown and draws nothing: its filter takes no feature.
	const layerId = layerName();
	const NONE: FilterSpecification = ['boolean', false];

	let entries = $state.raw<MarkerEntry[]>([]);
	let reported = false;

	$effect(() => {
		const map = context.map;
		const id = source.id;
		const options = {
			limit,
			key,
			filter,
			features: marker !== undefined,
			clusters: cluster !== undefined
		};
		if (!map) return;

		let frame = 0;
		const update = () => {
			frame = 0;
			// Out of the style while a new style loads, or with tiles loading:
			// the markers stay as they are until the source has them all.
			if (!map.getSource(id) || !map.isSourceLoaded(id)) return;

			const container = map.getContainer();
			const found = map.querySourceFeatures(id, options.filter ? { filter: options.filter } : {});
			const { entries: next, unkeyed } = selectMarkers(found, {
				project: (lngLat) => map.project(lngLat),
				width: container.clientWidth,
				height: container.clientHeight,
				margin: MARGIN,
				limit: options.limit,
				features: options.features,
				clusters: options.clusters,
				key: options.key,
				previous: new Map(entries.map((entry) => [entry.key, entry]))
			});

			if (unkeyed > 0 && !reported) {
				reported = true;
				report(
					new Error(
						`[maplibrex] <FeatureMarkers> in source "${id}" left out features without an id. ` +
							'Give the features ids, name the property that holds them with promoteId on the source, or pass key.'
					)
				);
			}
			if (next.length !== entries.length || next.some((entry, index) => entry !== entries[index])) {
				entries = next;
			}
		};
		// Once a frame at most, however many tiles load or moves fire in it.
		const schedule = () => {
			if (frame === 0) frame = requestAnimationFrame(update);
		};
		const onsourcedata = (event: MapSourceDataEvent) => {
			if (event.sourceId === id) schedule();
		};

		const subscriptions = [
			map.on('sourcedata', onsourcedata),
			map.on('move', schedule),
			map.on('resize', schedule)
		];
		untrack(schedule);

		return () => {
			cancelAnimationFrame(frame);
			for (const subscription of subscriptions) subscription.unsubscribe();
		};
	});

	/** The cluster recipe: the zoom at which it splits, from the source, and the camera there. */
	async function expand(entry: MarkerEntry): Promise<void> {
		const map = context.map;
		const instance = map?.getSource<GeoJSONSource>(source.id);
		if (!map || !instance) return;
		try {
			const zoom = await instance.getClusterExpansionZoom(
				Number(entry.feature.properties.cluster_id)
			);
			map.easeTo({ center: [entry.lngLat[0], entry.lngLat[1]], zoom });
		} catch (error) {
			report(error instanceof Error ? error : new Error(String(error)));
		}
	}

	function clusterOf(entry: MarkerEntry): MarkerCluster | null {
		return entry.count === undefined ? null : { count: entry.count, expand: () => expand(entry) };
	}
</script>

<Layer id={layerId} type="circle" filter={NONE} />

{#each entries as entry (entry.key)}
	<Marker
		lngLat={[entry.lngLat[0], entry.lngLat[1]]}
		{anchor}
		{offset}
		class={className}
		aria-label={label?.(entry.feature)}
		{tabindex}
		onclick={onclick
			? () => onclick({ feature: entry.feature, cluster: clusterOf(entry) })
			: undefined}
	>
		{#snippet content()}
			{@const group = clusterOf(entry)}
			{#if group}
				{@render cluster?.(entry.feature, group)}
			{:else}
				{@render marker?.(entry.feature)}
			{/if}
		{/snippet}
	</Marker>
{/each}
