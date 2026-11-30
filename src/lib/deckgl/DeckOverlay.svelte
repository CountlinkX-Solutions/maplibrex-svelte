<script lang="ts">
	import { Deck, type Layer, type LayersList } from '@deck.gl/core';
	import { MapLibreOverlay, type MapLibreOverlayProps } from '@deck.gl/maplibre';
	import type { Map as MapLibreMap } from 'maplibre-gl';
	import { untrack } from 'svelte';
	import { getMapContext, getReporter } from '../context.js';
	import { createHandOver, flattenLayers, placeable, type Waiting } from './layers.js';

	type Props = MapLibreOverlayProps & {
		/**
		 * Draws deck's layers in MapLibre's own WebGL2 context, as layers of the
		 * style, where a deck layer's `beforeId` puts it below a layer of the
		 * map. Otherwise deck draws on a canvas of its own over the map. deck.gl
		 * fixes it when the overlay is created, so changing it replaces the
		 * overlay with a new one.
		 * @defaultValue false
		 */
		interleaved?: boolean;
		/**
		 * Read-only binding to deck.gl's `MapLibreOverlay`, for `pickObject`,
		 * `pickObjects` and `pickMultipleObjects` once deck has loaded. `null`
		 * until the map has loaded, and once the component unmounts.
		 */
		overlay?: MapLibreOverlay | null;
	};

	let {
		interleaved = false,
		// Written for the parent to read through `bind:`, and never read here.
		/* eslint-disable no-useless-assignment */
		overlay = $bindable(null),
		/* eslint-enable no-useless-assignment */
		layers,
		...deckProps
	}: Props = $props();

	const context = getMapContext();
	const report = getReporter();

	// Read through `$derived`, which passes on only a new value: replacing a
	// spread props object with an equal one must not create the overlay anew.
	const stableInterleaved = $derived(interleaved);

	/** What deck starts from, and what a prop goes back to once it is unset. */
	const defaults = Deck.defaultProps as Record<string, unknown>;

	/** The overlay on the map, and what it was last handed. */
	type Current = {
		overlay: MapLibreOverlay;
		map: MapLibreMap;
		interleaved: boolean;
		/** The deck props handed, of which one unset since needs its default back. */
		props: Set<string>;
		/** Hands this overlay's deck the app's layers. */
		handOver: (layers: Layer[]) => Layer[];
		/** The layers put on top for want of their `beforeId`, as one comparable key. */
		waiting: string;
	};

	let current: Current | null = null;
	/** The missing `beforeId` reported for a layer, by layer id, so that it is reported once. */
	// Bookkeeping for reports, which nothing renders or reacts to.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const reported = new Map<string, string>();
	let checkPending = false;

	/**
	 * The deck props set now, but `layers`, each read, so that an effect
	 * calling this follows them all. An array is copied, so that one changed
	 * in place is new to deck.
	 */
	function settings(): Record<string, unknown> {
		const props: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(deckProps)) {
			if (value !== undefined) props[key] = Array.isArray(value) ? [...value] : value;
		}
		return props;
	}

	/** Reads the app's layers, and works out what `target` is handed of them. */
	function layersFor(target: Current, list: LayersList | undefined) {
		const all = flattenLayers(list);
		const { layers: placed, waiting } = target.interleaved
			? placeable(all, (id) => target.map.getLayer(id) !== undefined)
			: { layers: all, waiting: [] as Waiting[] };

		const handed = target.handOver(placed);
		target.waiting = waiting.map(({ id, beforeId }) => JSON.stringify([id, beforeId])).join();
		if (waiting.length > 0) scheduleCheck();
		return handed;
	}

	/**
	 * A layer is put on top for a moment during a style swap, until the
	 * library puts back the layer its `beforeId` names, so a missing target is
	 * reported only when the update is over, as the library does for its own
	 * layers. A layer added later moves it below that layer.
	 */
	function scheduleCheck() {
		if (checkPending) return;
		checkPending = true;
		queueMicrotask(() => {
			checkPending = false;
			const target = current;
			if (!target?.interleaved) return;

			const all = flattenLayers(untrack(() => layers));
			const { waiting } = placeable(all, (id) => target.map.getLayer(id) !== undefined);
			for (const [id] of reported) {
				if (!waiting.some((layer) => layer.id === id)) reported.delete(id);
			}
			for (const { id, beforeId } of waiting) {
				if (reported.get(id) === beforeId) continue;
				reported.set(id, beforeId);
				report(
					new Error(
						`[maplibrex] Deck layer "${id}" has beforeId "${beforeId}", which is not in the style. ` +
							`It is drawn on top until "${beforeId}" is added.`
					)
				);
			}
		});
	}

	// The overlay is a MapLibre control. It goes in once the map has loaded,
	// after the layers of the library are in the style, so that a deck layer
	// whose `beforeId` names one of them finds it. The server runs no effect,
	// so it never creates one.
	$effect(() => {
		const map = context.map;
		const ready = context.ready;
		const mode = stableInterleaved;
		if (!map || !ready) return;

		const created = untrack((): Current => {
			const target = {
				map,
				interleaved: mode,
				props: new Set<string>(),
				handOver: createHandOver(),
				waiting: ''
			} as Current;
			const props = settings();
			target.props = new Set(Object.keys(props));
			target.overlay = new MapLibreOverlay({
				...props,
				layers: layersFor(target, layers),
				interleaved: mode
			});
			return target;
		});

		// In interleaved mode deck places its layers again on every change of
		// the style. Registered before the overlay registers its own listener,
		// this runs first, and hands over on top a layer whose target the style
		// just lost, as when it is rebuilt, or back in place once it is there.
		const onStyleData = () => {
			if (current !== created) return;
			untrack(() => {
				const before = created.waiting;
				const handed = layersFor(created, layers);
				if (created.waiting !== before) created.overlay.setProps({ layers: handed });
			});
		};
		if (mode) map.on('styledata', onStyleData);

		// deck.gl refuses a second interleaved overlay on one map, and a map
		// without WebGL2, by throwing from the control's `onAdd`.
		try {
			map.addControl(created.overlay);
		} catch (error) {
			map.off('styledata', onStyleData);
			report(error instanceof Error ? error : new Error(String(error)));
			return;
		}

		current = created;
		overlay = created.overlay;

		return () => {
			map.off('styledata', onStyleData);
			if (current === created) current = null;
			overlay = null;
			map.removeControl(created.overlay);
		};
	});

	// Every other change is handed to the same overlay, which passes it to
	// deck: deck matches layers by id and keeps what did not change.
	$effect(() => {
		const props = settings();
		const list = layers;
		flattenLayers(list);

		untrack(() => {
			const target = current;
			if (!target) return;

			const update: Record<string, unknown> = { ...props };
			for (const key of target.props) if (!(key in props)) update[key] = defaults[key];
			target.props = new Set(Object.keys(props));
			update.layers = layersFor(target, list);
			target.overlay.setProps(update);
		});
	});
</script>
