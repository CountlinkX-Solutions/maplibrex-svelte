<script lang="ts">
	import { untrack } from 'svelte';
	import { getLayerContext, getPointerHub } from '../../context.js';
	import {
		featuresOf,
		type PointerListener,
		type PointerRegistration
	} from '../../internal/pointer.js';
	import type { FeatureEvent } from '../../types.js';

	type Props = {
		/**
		 * The layers whose features the handlers receive. Defaults to the
		 * enclosing layer component when nested in one, and to every layer in
		 * the style otherwise. A layer not in the style at the moment is left
		 * out.
		 */
		layers?: string[];
		/**
		 * Every click on the map, a tap included, with the features under it,
		 * top-most first. Called with an empty list when nothing is hit.
		 */
		onclick?: (event: FeatureEvent) => void;
		/**
		 * Every move of a mouse or a pen over the map, with the features under
		 * it. Not called for the mouse events a browser emulates after a tap.
		 */
		onmousemove?: (event: FeatureEvent) => void;
	};

	let { layers, onclick, onmousemove }: Props = $props();

	const hub = getPointerHub();
	const layer = getLayerContext();

	const resolved = $derived(layers ?? (layer ? [layer.id] : undefined));
	// Compared by value: a `layers` array written inline is a new array on
	// every render of the parent, with the same ids.
	const key = $derived(resolved === undefined ? null : resolved.join('\u0000'));
	const clicks = $derived(onclick !== undefined);
	const moves = $derived(onmousemove !== undefined);

	// The handlers are read when the event comes, so the latest closure is
	// called and a new one costs nothing.
	const listener: PointerListener = {
		get layers() {
			return resolved;
		},
		get clicks() {
			return clicks;
		},
		get moves() {
			return moves;
		},
		click(event, features) {
			onclick?.({ event, features: featuresOf(features, resolved) });
		},
		move(event, features) {
			onmousemove?.({ event, features: featuresOf(features, resolved) });
		}
	};

	let registration: PointerRegistration | undefined;

	$effect(() => {
		const current = hub.add(listener);
		registration = current;
		return () => {
			current.remove();
			if (registration === current) registration = undefined;
		};
	});

	$effect(() => {
		void key;
		void clicks;
		void moves;
		untrack(() => registration?.update());
	});
</script>
