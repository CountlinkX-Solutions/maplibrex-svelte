<script lang="ts">
	import { Marker as MapLibreMarker } from 'maplibre-gl';
	import type { LngLatLike, MarkerOptions } from 'maplibre-gl';
	import { untrack, type Snippet } from 'svelte';
	import type { AriaRole } from 'svelte/elements';
	import { getMapContext, provideMarkerContext } from '../../context.js';
	import { applyAttributes, restoreAttributes } from '../../internal/attributes.js';
	import { bindEvents } from '../../internal/bind-events.svelte.js';
	import { sameLngLat, sameNumber } from '../../internal/camera.js';
	import { stableKey } from '../../internal/stable-key.js';
	import type { MarkerEventProps } from '../../types.js';

	type Props = MarkerEventProps &
		Omit<MarkerOptions, 'element'> & {
			/** Two-way while `draggable`: the drag writes the new position back. */
			lngLat: LngLatLike;
			/** Applied to the custom element wrapper when `content` is given. */
			class?: string;
			/** Read-only binding to the underlying marker. */
			marker?: MapLibreMarker | null;
			/**
			 * Replaces the default pin with your own markup. Only this snippet
			 * becomes the marker element.
			 */
			content?: Snippet<[{ marker: MapLibreMarker }]>;
			/**
			 * Components that attach to this marker, such as a nested `<Popup>`.
			 * They render no marker DOM, so the default pin survives.
			 */
			children?: Snippet;
			/**
			 * The marker's accessible name, on the marker element. Unset, a
			 * default pin keeps MapLibre's own, "Map marker" or
			 * `options.locale['Marker.Title']`, and custom content has none.
			 */
			'aria-label'?: string;
			/**
			 * On the marker element. Unset, a default pin keeps the role MapLibre
			 * gives it, `button` while draggable or with a popup and `img`
			 * otherwise, and custom content has none.
			 */
			role?: AriaRole;
			/**
			 * Makes the marker element focusable, which MapLibre does itself only
			 * for a marker with a popup and a draggable default pin. While it is
			 * set, Enter and Space pressed on the marker do what a click on it
			 * does: they call `onclick` and open or close a nested `<Popup>`.
			 */
			tabindex?: number;
		};

	let {
		lngLat = $bindable(),
		class: className,
		marker = $bindable(null),
		content,
		children,
		'aria-label': ariaLabel,
		role,
		tabindex,
		offset,
		draggable,
		rotation,
		rotationAlignment,
		pitchAlignment,
		opacity,
		opacityWhenCovered,
		subpixelPositioning,
		...rest
	}: Props = $props();

	const context = getMapContext();

	// Split by capability: these have no setter on Marker, so a change to any of
	// them can only be honoured by building a new marker.
	const constructorOnly = $derived({
		color: rest.color,
		scale: rest.scale,
		anchor: rest.anchor,
		className: rest.className,
		clickTolerance: rest.clickTolerance
	});
	const recreateKey = $derived(stableKey(constructorOnly));

	const accessibility = $derived({ 'aria-label': ariaLabel, role, tabindex });
	// MapLibre leaves an attribute alone only when the element has it before
	// `addTo`; one it set itself it sets again whenever dragging or the popup
	// changes. So which of them the app gives decides when the marker is
	// built, and only their values change in place, which keeps focus.
	const givenAttributes = $derived(
		Object.entries(accessibility)
			.filter(([, value]) => value !== undefined)
			.map(([name]) => name)
			.join(' ')
	);

	let contentNode = $state<HTMLDivElement | null>(null);

	// Decided by the `content` snippet alone. Keying this on `children` made a
	// nested <Popup> count as marker markup, which replaced the default pin with
	// an empty element and produced an invisible 0x0 marker.
	const usesCustomElement = $derived(content !== undefined);

	provideMarkerContext({
		get marker() {
			return marker;
		}
	});

	/**
	 * Whether the blocks below that render once the marker exists read it yet.
	 * From Svelte 5.58.1, a block that reads state an effect writes re-runs at
	 * once, and copies every write the effects before it made in the same
	 * flush, so markers mounting together cost the square of their number
	 * (#103). Until the first marker is built the blocks read this alone, and
	 * it turns true in a microtask, after the flush, where the writes of every
	 * marker mounted with this one go in one update. From then on the blocks
	 * read `marker` and follow it at once, as before.
	 */
	let revealed = $state(false);
	let revealing = false;

	// The element holding `content` is the marker element, and MapLibre keeps
	// classes of its own on it, which its stylesheet positions the marker by.
	// Written as `class`, a change would replace them, so the app's classes
	// are added and removed one by one. Declared before the marker is built,
	// so they are on the element when it is, as an attribute would be.
	$effect(() => {
		const element = contentNode;
		const names = (className ?? '').split(/\s+/).filter(Boolean);
		if (!element || names.length === 0) return;

		untrack(() => element.classList.add(...names));
		return () => element.classList.remove(...names);
	});

	$effect(() => {
		const map = context.map;
		const element = contentNode;
		void recreateKey;
		void givenAttributes;

		if (!map) return;
		if (usesCustomElement && !element) return;

		const instance = untrack(() => {
			const created = new MapLibreMarker({
				...constructorOnly,
				...(element ? { element } : {}),
				...(offset !== undefined ? { offset } : {}),
				...(draggable !== undefined ? { draggable } : {}),
				...(rotation !== undefined ? { rotation } : {}),
				...(rotationAlignment !== undefined ? { rotationAlignment } : {}),
				...(pitchAlignment !== undefined ? { pitchAlignment } : {}),
				...(opacity !== undefined ? { opacity } : {}),
				...(opacityWhenCovered !== undefined ? { opacityWhenCovered } : {}),
				...(subpixelPositioning !== undefined ? { subpixelPositioning } : {})
			});
			applyAttributes(created.getElement(), accessibility);

			return created.setLngLat(lngLat).addTo(map);
		});

		marker = instance;
		if (!revealing) {
			revealing = true;
			queueMicrotask(() => (revealed = true));
		}

		return () => {
			marker = null;
			instance.remove();
			// Custom content is the same element for the marker built next.
			restoreAttributes(instance.getElement());
		};
	});

	$effect(() => {
		const instance = marker;
		const next = accessibility;
		if (!instance) return;
		untrack(() => applyAttributes(instance.getElement(), next));
	});

	// MapLibre gives Enter and Space to a marker only to toggle its popup, and
	// none to a click handler, so a marker made focusable for one would do
	// nothing from the keyboard.
	$effect(() => {
		const instance = marker;
		const focusable = tabindex !== undefined;
		if (!instance || !focusable) return;

		const element = instance.getElement();
		const activate = (event: KeyboardEvent) => {
			// A key pressed on focusable content inside the marker is its own.
			if (event.target !== element) return;
			if (event.key !== 'Enter' && event.key !== ' ') return;
			if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;

			// Keeps Space from scrolling the page, and MapLibre's keypress
			// handler from toggling the popup a second time.
			event.preventDefault();
			// The click MapLibre turns into the marker's `click`. It does not
			// bubble: it is no click on the map, which would have no point to be at.
			element.dispatchEvent(new MouseEvent('click', { cancelable: true, view: window }));
			instance.togglePopup();
		};

		element.addEventListener('keydown', activate);
		return () => element.removeEventListener('keydown', activate);
	});

	// Position: props to marker, guarded so the drag write-back below cannot
	// bounce back and fight the pointer.
	$effect(() => {
		const instance = marker;
		const next = lngLat;
		if (!instance) return;
		if (sameLngLat(instance.getLngLat(), next)) return;

		untrack(() => instance.setLngLat(next));
	});

	// Position: marker to props, so `bind:lngLat` reflects a drag.
	$effect(() => {
		const instance = marker;
		if (!instance) return;

		const sync = () => {
			const next = instance.getLngLat();
			if (!sameLngLat(lngLat, next)) lngLat = [next.lng, next.lat];
		};

		const subscriptions = [instance.on('drag', sync), instance.on('dragend', sync)];

		return () => {
			for (const subscription of subscriptions) subscription.unsubscribe();
		};
	});

	// Everything MapLibre exposes a setter for is updated in place. An unset
	// prop goes back to the value MapLibre uses when the option is not given,
	// since none of these setters has a way to reset.
	$effect(() => {
		const instance = marker;
		// MapLibre's default offset lifts its own pin so that the tip marks the
		// position; a custom element has none.
		const next = offset ?? (usesCustomElement ? [0, 0] : [0, -14]);
		if (!instance) return;
		untrack(() => instance.setOffset(next));
	});

	$effect(() => {
		const instance = marker;
		const next = draggable ?? false;
		if (!instance) return;
		untrack(() => instance.setDraggable(next));
	});

	$effect(() => {
		const instance = marker;
		const next = rotation ?? 0;
		if (!instance) return;
		if (sameNumber(instance.getRotation(), next)) return;
		untrack(() => instance.setRotation(next));
	});

	$effect(() => {
		const instance = marker;
		const next = rotationAlignment ?? 'auto';
		if (!instance) return;
		untrack(() => instance.setRotationAlignment(next));
	});

	// Unset, the pitch alignment follows the rotation alignment, as MapLibre
	// does for a marker created without one.
	$effect(() => {
		const instance = marker;
		const next = pitchAlignment ?? 'auto';
		void rotationAlignment;
		if (!instance) return;
		untrack(() => instance.setPitchAlignment(next));
	});

	$effect(() => {
		const instance = marker;
		const next = { opacity, opacityWhenCovered };
		if (!instance) return;
		untrack(() => {
			// The setter keeps a value it is not given, and called with neither
			// it puts both defaults back, so it is called that way first.
			instance.setOpacity();
			if (next.opacity !== undefined || next.opacityWhenCovered !== undefined) {
				instance.setOpacity(next.opacity, next.opacityWhenCovered);
			}
		});
	});

	$effect(() => {
		const instance = marker;
		const next = subpixelPositioning ?? false;
		if (!instance) return;
		untrack(() => instance.setSubpixelPositioning(next));
	});

	bindEvents(
		() => marker,
		() => rest
	);
</script>

{#if usesCustomElement}
	<!-- `hidden`, not an inline style: a strict CSP blocks style attributes. -->
	<div hidden aria-hidden="true">
		<div bind:this={contentNode}>
			{#if revealed && marker}
				{@render content?.({ marker })}
			{/if}
		</div>
	</div>
{/if}

{#if revealed && marker}
	{@render children?.()}
{/if}
