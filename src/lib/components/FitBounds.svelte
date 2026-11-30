<script lang="ts">
	import { getVersion } from 'maplibre-gl';
	import type { FitBoundsOptions, LngLatBoundsLike, Map as MapLibreMap } from 'maplibre-gl';
	import { untrack } from 'svelte';
	import { getMapContext } from '../context.js';
	import { additivePadding, boundsKey, maplibreAtLeast, paddingOptions } from '../internal/fit.js';

	type Props = Omit<FitBoundsOptions, 'center' | 'zoom'> & {
		/**
		 * The bounds to fit the camera to. The camera is fitted when this
		 * component mounts with bounds, and again whenever their corners change:
		 * a new array with the same corners does not fit again. `undefined`
		 * leaves the camera where it is.
		 */
		bounds: LngLatBoundsLike | undefined;
		/**
		 * Frames the bounds within `padding` alone, instead of within `padding`
		 * added to the map's padding, and the map takes `padding` as its own.
		 * From maplibre-gl 6.12; on earlier releases the bounds are framed the
		 * same way and the map keeps its own padding.
		 * @defaultValue false
		 */
		absolutePadding?: boolean;
		/**
		 * Any value. Changing it fits the camera to the same bounds again, for
		 * a "show all" button after the user has moved the map.
		 */
		refit?: unknown;
	};

	let { bounds, refit, ...options }: Props = $props();

	const context = getMapContext();
	const key = $derived(boundsKey(bounds));
	// Through a derived, as `key` is: a prop read straight from a spread
	// object changes whenever the object does, with the same value.
	const trigger = $derived(refit);

	// Read once: the release cannot change while the page runs.
	const absolutePaddingSupported = maplibreAtLeast(getVersion(), 6, 12);

	function hasSize(container: HTMLElement): boolean {
		return container.clientWidth > 0 && container.clientHeight > 0;
	}

	function fit(map: MapLibreMap, target: LngLatBoundsLike): void {
		const container = map.getContainer();
		const canvas = map.getCanvas();
		// A container that took its size in this very update is measured by
		// MapLibre's ResizeObserver only later, and a fit now would frame the
		// bounds for the size it had before.
		if (
			canvas.clientWidth !== container.clientWidth ||
			canvas.clientHeight !== container.clientHeight
		) {
			map.resize();
		}

		const { absolutePadding, ...rest } = options;
		const resolved: FitBoundsOptions = { ...rest };
		const padding = rest.padding;
		if (absolutePadding && absolutePaddingSupported) {
			resolved.absolutePadding = true;
			// Given a number, MapLibre 6.12 to 6.19 frame the bounds within it but
			// leave the map's padding as it was, which moves them off centre. Every
			// side spelled out, the map takes the padding as documented.
			resolved.padding = paddingOptions(padding);
		} else if (absolutePadding) {
			resolved.padding = additivePadding(padding, map.getPadding());
		}
		// Nothing is drawn before the first load, so a fit then goes straight to
		// the bounds, as the `bounds` prop of the map does.
		if (!context.ready) resolved.animate = false;

		map.fitBounds(target, resolved);
	}

	$effect(() => {
		const map = context.map;
		void key;
		void trigger;
		const target = untrack(() => bounds);
		if (!map || target === undefined) return;

		return untrack(() => {
			const container = map.getContainer();
			if (hasSize(container)) {
				fit(map, target);
				return;
			}

			// MapLibre measures a container with no size as 400 by 300 pixels, so
			// a fit now would frame the bounds for a viewport that is not there.
			// It waits for the map to take the size the container gets, and for
			// the resize to finish firing its events before the fit fires its own.
			let cancelled = false;
			const subscription = map.on('resize', () => {
				if (!hasSize(container)) return;
				subscription.unsubscribe();
				queueMicrotask(() => {
					if (!cancelled) fit(map, target);
				});
			});
			return () => {
				cancelled = true;
				subscription.unsubscribe();
			};
		});
	});
</script>
