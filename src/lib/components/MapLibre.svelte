<script lang="ts">
	import { ErrorEvent, getVersion, Map as MapLibreMap } from 'maplibre-gl';
	import type {
		CameraOptions,
		LngLatBoundsLike,
		LngLatLike,
		MapOptions,
		PaddingOptions,
		StyleSpecification
	} from 'maplibre-gl';
	import { tick, untrack, type Snippet } from 'svelte';
	import type { AriaRole } from 'svelte/elements';
	import {
		provideMapContext,
		provideReporter,
		setPointerHub,
		setStyleRegistry
	} from '../context.js';
	import { applyAttributes } from '../internal/attributes.js';
	import {
		CAMERA_KEYS,
		sameBounds,
		sameCamera,
		sameLngLat,
		sameNumber,
		type CameraKey,
		type CameraValues
	} from '../internal/camera.js';
	import { bindEvents } from '../internal/bind-events.svelte.js';
	import { deepEqual } from '../internal/deep-equal.js';
	import { maplibreAtLeast } from '../internal/fit.js';
	import {
		applyConstraint,
		constraintsOf,
		planConstraintChanges,
		type ConstraintKey,
		type ConstraintState,
		type Constraints
	} from '../internal/constraints.js';
	import { createPointerHub } from '../internal/pointer.js';
	import { createStyleRegistry } from '../internal/registry.js';
	import { trackStyle, type StyleTracker } from '../internal/style-status.js';
	import {
		handlerOptionsOf,
		planInteractionChanges,
		readInteractionState,
		type HandlerState,
		type InteractionRequest
	} from '../internal/interactions.js';
	import type { CameraMode, LngLatBoundsTuple, MapEventProps, MapStatus } from '../types.js';

	type Props = MapEventProps & {
		/**
		 * A style URL or an inline style specification. Changing it swaps the
		 * style in place instead of recreating the map, whenever it changes:
		 * before the first style has loaded, and after a style failed.
		 */
		mapStyle: StyleSpecification | string;
		/** Two-way. Written back as a `[lng, lat]` tuple as the user pans. */
		center?: LngLatLike;
		/** Two-way. */
		zoom?: number;
		/** Two-way. */
		bearing?: number;
		/** Two-way. */
		pitch?: number;
		/**
		 * Fitted once, on creation, in place of `center` and `zoom`, which then
		 * hold the fitted camera when bound; `bearing` and `pitch` still apply.
		 * To fit later, or to bounds that change, use `<FitBounds>`.
		 */
		bounds?: LngLatBoundsLike;
		/**
		 * Insets the viewport, which moves the vanishing point off centre.
		 * Compared by value: setting the map's padding stops a camera move in
		 * flight, so an equal padding passed again is not set. Unsetting it
		 * goes back to no padding.
		 */
		padding?: PaddingOptions;
		/**
		 * The lowest zoom the camera goes to. Like the other camera limits, it
		 * follows changes, calling MapLibre's setter of the same name, here
		 * `setMinZoom`, only when the value changes, and bound camera props end
		 * where a new limit puts the camera. Unsetting a limit goes back to what
		 * `options` gave the map, or to MapLibre's default. @defaultValue -2
		 */
		minZoom?: number;
		/** The highest zoom; a camera limit, see `minZoom`. @defaultValue 22 */
		maxZoom?: number;
		/** The lowest pitch; a camera limit, see `minZoom`. @defaultValue 0 */
		minPitch?: number;
		/** The highest pitch; a camera limit, see `minZoom`. @defaultValue 60 */
		maxPitch?: number;
		/**
		 * The area the camera stays within; a camera limit, see `minZoom`.
		 * Compared by its corners. Longitudes from `-Infinity` to `Infinity`
		 * limit the latitude alone, which MapLibre documents from 6.16.
		 */
		maxBounds?: LngLatBoundsLike;
		/**
		 * Draws copies of the world beside it when zoomed out; a camera limit,
		 * see `minZoom`. @defaultValue true
		 */
		renderWorldCopies?: boolean;
		/**
		 * Enables or disables gesture handlers at runtime. Omitted keys are left
		 * alone. A handler whose `enable` takes options also takes them here,
		 * such as `scrollZoom: { around: 'center' }` or, from maplibre-gl 6.15,
		 * `dragRotate: { around: 'pointer' }`; they are compared by value.
		 * `true` stands for the options the map was created with in `options`,
		 * or MapLibre's defaults, which its own `enable` would drop.
		 */
		interactions?: InteractionRequest;
		/**
		 * How camera prop changes are applied. Each camera prop assigned is a
		 * target the map keeps moving to until it gets there, also when another
		 * one is assigned during the move; a gesture or a camera call on the map
		 * ends it. @defaultValue 'ease'
		 */
		cameraMode?: CameraMode;
		/**
		 * Escape hatch for any `MapOptions` this component does not surface.
		 * Read once, when the map is created: later changes have no effect. The
		 * props of this component are what follows changes: `mapStyle`, the
		 * camera props, `padding`, the camera limits from `minZoom` to
		 * `renderWorldCopies`, which win over the same keys here, `interactions`
		 * and `cameraMode`; `bounds` is read once too.
		 */
		options?: Partial<Omit<MapOptions, 'container' | 'style'>>;
		/**
		 * Read-only binding to the underlying instance. Stays `null` when the map
		 * could not be created.
		 */
		map?: MapLibreMap | null;
		/**
		 * Read-only binding: `true` from the map's first `load` event until the
		 * map is removed. It turns `true` in the same update in which `status`
		 * first becomes `'ready'`, and unlike `status` it stays `true` while a
		 * new `mapStyle` loads or after one fails.
		 */
		ready?: boolean;
		/**
		 * Read-only binding. `'loading'` until the first style is shown and again
		 * while a new `mapStyle` loads; `'ready'` when the map shows the current
		 * `mapStyle` and everything in the tree has been applied to it; `'error'`
		 * when the map could not be created or the current `mapStyle` failed to
		 * load. Setting another `mapStyle` after a failure loads it as usual.
		 * Errors about tiles, sprites, glyphs or images do not change it.
		 */
		status?: MapStatus;
		/** Read-only binding: the `Error` behind an `'error'` status, otherwise `null`. */
		error?: Error | null;
		/**
		 * Read-only binding: the bounds of what the map shows, as
		 * `[[west, south], [east, north]]`, as `map.getBounds()` reports them.
		 * Written once the map has loaded, and again each time a move ends
		 * somewhere else, not on every frame of it: what an app loads data for.
		 * `null` until the map has loaded.
		 */
		visibleBounds?: LngLatBoundsTuple | null;
		/**
		 * Rendered inside the map container, in place of the map, when the map
		 * could not be created: whenever the MapLibre `Map` constructor throws,
		 * which from maplibre-gl 6.7 includes a browser that cannot provide a
		 * WebGL2 context. Not rendered when a style fails to load,
		 * since the map exists then and a new `mapStyle` recovers it.
		 */
		fallback?: Snippet<[{ error: Error }]>;
		/**
		 * MapLibre's `error` event: a style, tile, sprite or glyph request that
		 * fails, a style that does not validate, and the problems this library
		 * finds in the tree. Also called once when the map cannot be created,
		 * with an `ErrorEvent` the library builds and no `target`, as there is no
		 * map to fire it; `event.error` is then whatever the `Map` constructor
		 * threw, such as MapLibre's `GPUInitializationError` in a browser without
		 * WebGL2. Without a handler, all of these are written to the console.
		 */
		onerror?: (event: ErrorEvent) => void;
		/**
		 * The map's accessible name. Like the other ARIA props it goes to
		 * MapLibre's canvas, the element that takes keyboard focus, and not to
		 * the container. Unset, the canvas keeps the name MapLibre gives it:
		 * "Map", or `options.locale['Map.Title']`. Follows changes.
		 */
		'aria-label'?: string;
		/** Names the canvas after the element with this id, such as a visible heading. */
		'aria-labelledby'?: string;
		/** Describes the canvas with the element with this id, such as a note on the keys. */
		'aria-describedby'?: string;
		/** Replaces the role MapLibre gives the canvas. @defaultValue 'region' */
		role?: AriaRole;
		class?: string;
		style?: string;
		children?: Snippet<[{ map: MapLibreMap }]>;
	};

	let {
		mapStyle,
		center = $bindable(),
		zoom = $bindable(),
		bearing = $bindable(),
		pitch = $bindable(),
		bounds,
		padding,
		minZoom,
		maxZoom,
		minPitch,
		maxPitch,
		maxBounds,
		renderWorldCopies,
		interactions,
		cameraMode = 'ease',
		options,
		map = $bindable(null),
		ready = $bindable(false),
		visibleBounds = $bindable(null),
		// Written for the parent to read through `bind:`, and never read here.
		/* eslint-disable no-useless-assignment */
		status = $bindable('loading'),
		error = $bindable(null),
		/* eslint-enable no-useless-assignment */
		fallback,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		'aria-describedby': ariaDescribedby,
		role,
		class: className,
		style: containerStyle,
		children,
		...events
	}: Props = $props();

	let container = $state<HTMLDivElement | null>(null);
	let styleEpoch = $state(0);
	/** Why the map could not be created, which the fallback is rendered for. */
	let failure = $state<Error | null>(null);
	let tracker: StyleTracker | null = null;
	/**
	 * The camera limits this component gave the map, and the ones `options`
	 * gave it, which unsetting a prop goes back to.
	 */
	let limited: { instance: MapLibreMap; state: ConstraintState; initial: Constraints } | null =
		null;

	/**
	 * The options each gesture handler was created with, in `options`, which
	 * `true` in `interactions` turns it on with, and the ones it has now.
	 */
	let handled: { instance: MapLibreMap; state: HandlerState } | null = null;

	/** The camera limit props that are set. */
	function requestedLimits(): Constraints {
		return constraintsOf({ minZoom, maxZoom, minPitch, maxPitch, maxBounds, renderWorldCopies });
	}

	provideMapContext({
		get map() {
			return map;
		},
		get ready() {
			return ready;
		},
		get styleEpoch() {
			return styleEpoch;
		}
	});

	// Errors the library finds go where MapLibre's own go: to `onerror`, or to
	// the console when nobody listens. They are told apart from style failures.
	const ownErrors = new WeakSet<object>();
	function report(reported: Error): void {
		ownErrors.add(reported);
		untrack(() => map)?.fire(new ErrorEvent(reported));
	}
	provideReporter(report);

	const registry = createStyleRegistry({
		report,
		// Once Svelte has run the effects of the current update, the components
		// mounting in it have registered their sources.
		defer: (check) => void tick().then(check)
	});
	setStyleRegistry(registry);

	// Asks the map which features are under the pointer once per pointer
	// event, for every component in the tree that reads them. Hover state goes
	// through the registry, so a style swap or a source recreate puts it back.
	const pointer = createPointerHub({ registry, report });
	setPointerHub(pointer);

	function readCamera(instance: MapLibreMap, key: CameraKey): unknown {
		if (key === 'center') return instance.getCenter();
		if (key === 'zoom') return instance.getZoom();
		if (key === 'bearing') return instance.getBearing();
		return instance.getPitch();
	}

	function reportCreationFailure(reason: Error): void {
		const handler = events.onerror;
		if (handler) handler(new ErrorEvent(reason));
		else console.error(reason);
	}

	// Creation depends on the container element alone. Every other prop is read
	// untracked so that a zoom change never tears the WebGL context down.
	$effect(() => {
		const element = container;
		if (!element) return;

		return untrack(() => {
			status = 'loading';
			error = null;
			failure = null;

			const fitsBounds = (bounds ?? options?.bounds) !== undefined;
			const limits = requestedLimits();
			const initialLimits = constraintsOf(options);
			let instance: MapLibreMap;
			try {
				instance = new MapLibreMap({
					...options,
					...limits,
					container: element,
					style: mapStyle,
					...(center !== undefined && { center }),
					...(zoom !== undefined && { zoom }),
					...(bearing !== undefined && { bearing }),
					...(pitch !== undefined && { pitch }),
					...(bounds !== undefined && { bounds }),
					// MapLibre fits `bounds` at bearing 0 unless told otherwise, while
					// `bounds` stands in for `center` and `zoom` alone.
					...(fitsBounds &&
						bearing !== undefined && {
							fitBoundsOptions: { bearing, ...options?.fitBoundsOptions }
						})
				});
			} catch (thrown) {
				// From maplibre-gl 6.7 a missing WebGL context always ends here, as a
				// GPUInitializationError, with the container cleaned up. Thrown out of
				// this effect it would be uncaught, with no map to report it on.
				const reason = thrown instanceof Error ? thrown : new Error(String(thrown));
				failure = reason;
				status = 'error';
				error = reason;
				reportCreationFailure(reason);
				return;
			}

			const styles = trackStyle(instance, mapStyle, {
				onchange: (nextStatus, nextError) => {
					status = nextStatus;
					error = nextError;
				},
				isOwnError: (candidate) => ownErrors.has(candidate as object),
				transformStyle: options?.transformStyle,
				firstStyleTransformed: maplibreAtLeast(getVersion(), 6, 16)
			});
			tracker = styles;
			const handlerOptions = handlerOptionsOf(options);
			handled = { instance, state: { initial: handlerOptions, applied: { ...handlerOptions } } };
			limited = {
				instance,
				initial: initialLimits,
				state: {
					held: { ...initialLimits, ...limits },
					owned: new Set(Object.keys(limits) as ConstraintKey[])
				}
			};
			map = instance;
			pointer.start(instance);
			// MapLibre fits `bounds` after applying the camera props, and keeps the
			// camera within its limits, so the map may not be where they say.
			// Unless they say so too, the camera props would take it back there.
			if (fitsBounds || Object.keys({ ...initialLimits, ...limits }).length > 0) {
				writeBack(instance);
			}

			const subscriptions = [
				instance.on('load', () => {
					registry.start(instance);
					ready = true;
					styleEpoch += 1;
					styles.mapLoaded();
				}),
				// Fired only when a style is replaced wholesale, as opposed to diffed:
				// the previous style and everything added to it are already gone.
				instance.on('styledataloading', () => {
					styles.styleLoading();
					registry.styleLoading();
				}),
				// Fired once a replacement style is usable, whether MapLibre rebuilt it
				// or diffed the old one into it, on every release from 6.7. MapLibre
				// documents it as the moment to add sources and layers again.
				instance.on('style.load', () => {
					if (registry.started) {
						registry.styleLoaded();
						styleEpoch += 1;
					}
					styles.styleLoaded();
				}),
				instance.on('sourcedata', () => registry.sourcesChanged())
			];

			// A keyed `{#each}` moves layer anchors without running any effect, so
			// the document around the map is watched for moves. Changes inside
			// MapLibre's own container (markers, popups, controls) hold no anchor.
			const observer = new MutationObserver((records) => {
				const moved = records.some(
					(record) => record.addedNodes.length > 0 && !element.contains(record.target)
				);
				if (moved) registry.reorder();
			});
			if (element.parentNode) {
				observer.observe(element.parentNode, { childList: true, subtree: true });
			}

			return () => {
				observer.disconnect();
				for (const subscription of subscriptions) subscription.unsubscribe();
				styles.destroy();
				tracker = null;
				pointer.stop();
				registry.stop();
				ready = false;
				status = 'loading';
				error = null;
				map = null;
				instance.remove();
			};
		});
	});

	// Every change is passed on, from the moment the map exists: a style picked
	// while the first one loads, or one assigned after it failed, must not be
	// lost. The registry puts back what a swap drops, on the `style.load` that
	// follows.
	$effect(() => {
		const instance = map;
		const nextStyle = mapStyle;
		if (!instance) return;

		// A diffed style fires `style.load` inside this call, and what reacts to
		// it must not subscribe this effect to anything.
		untrack(() => tracker?.request(nextStyle));
	});

	/**
	 * The camera as the props last held it, what this component last wrote
	 * back to them, and the targets of the camera move it started that the map
	 * has not reached yet. Plain variables: the effects below compare against
	 * them and must not re-run when they change.
	 */
	let seen: CameraValues = {};
	let written: CameraValues = {};
	let targets: CameraValues = {};
	/** A camera move this component started has not ended yet. */
	let commanded = false;
	/** A camera call of this component is running, which ends the move it replaces. */
	let commanding = false;

	/**
	 * Writes where the map is to each camera prop that disagrees with it. What
	 * was written is kept so that the props -> map effect can tell these
	 * writes from a value the parent assigned.
	 */
	function writeBack(instance: MapLibreMap): void {
		const nextCenter = instance.getCenter();
		if (!sameLngLat(center, nextCenter)) {
			center = written.center = [nextCenter.lng, nextCenter.lat];
		}
		if (!sameNumber(zoom, instance.getZoom())) zoom = written.zoom = instance.getZoom();
		if (!sameNumber(bearing, instance.getBearing())) {
			bearing = written.bearing = instance.getBearing();
		}
		if (!sameNumber(pitch, instance.getPitch())) pitch = written.pitch = instance.getPitch();
	}

	// Map -> props. Every frame of a move is written back, including the frames
	// of an animation this component started, so a bound prop shows where the
	// map is.
	$effect(() => {
		const instance = map;
		if (!instance) return;

		const sync = () => writeBack(instance);

		// A move ends at its targets, or where a gesture or a call on the map that
		// interrupted it left the camera. Either way the targets are spent; the
		// end of a move replaced by this component's next call is not.
		const ended = () => {
			if (commanding) return;
			commanded = false;
			targets = {};
		};

		const subscriptions = [
			instance.on('move', sync),
			instance.on('rotate', sync),
			instance.on('pitch', sync),
			instance.on('moveend', ended)
		];

		return () => {
			for (const subscription of subscriptions) subscription.unsubscribe();
		};
	});

	// Map -> visibleBounds, once the view has settled. The moves before the
	// first load are setup: the style's own camera may still replace them.
	$effect(() => {
		const instance = map;
		if (!instance) return;

		const settled = () => {
			if (!ready) return;
			const next = instance.getBounds().toArray() as LngLatBoundsTuple;
			if (!sameBounds(visibleBounds, next)) visibleBounds = next;
		};

		const subscriptions = [instance.on('load', settled), instance.on('moveend', settled)];
		return () => {
			for (const subscription of subscriptions) subscription.unsubscribe();
		};
	});

	// Camera limits, before the camera props below, so that a camera prop
	// assigned in the same update goes to the map under the new limits.
	$effect(() => {
		const instance = map;
		const requested = requestedLimits();
		if (!instance) return;

		untrack(() => {
			if (limited?.instance !== instance) return;
			const { state, initial } = limited;
			const changes = planConstraintChanges(state, requested, initial, {
				maxZoom: instance.getMaxZoom(),
				maxPitch: instance.getMaxPitch()
			});
			state.owned = new Set(Object.keys(requested) as ConstraintKey[]);
			if (changes.length === 0) return;

			for (const change of changes) {
				// Recorded even when MapLibre refuses it, so that the refusal is
				// reported once rather than on every update.
				state.held = { ...state.held, [change.key]: change.value };
				try {
					applyConstraint(instance, change);
				} catch (thrown) {
					report(thrown instanceof Error ? thrown : new Error(String(thrown)));
				}
			}
			// A limit that moves the camera fires no move from `setMaxBounds`
			// before maplibre-gl 6.18.
			writeBack(instance);
		});
	});

	// Props -> map. Only a prop the parent assigned becomes a target: a value
	// this component wrote back is where the map already is. Each target is
	// kept until the move ends, and sent again with any later one, since a new
	// camera call stops the move in progress where it is.
	$effect(() => {
		const instance = map;
		const props: CameraValues = { center, zoom, bearing, pitch };
		if (!instance) return;

		untrack(() => {
			let assigned = false;
			for (const key of CAMERA_KEYS) {
				const value = props[key];
				if (sameCamera(key, value, seen[key])) continue;
				seen = { ...seen, [key]: value };
				if (value === undefined || sameCamera(key, value, written[key])) continue;
				targets = { ...targets, [key]: value };
				assigned = true;
			}
			if (!assigned) return;

			const away = CAMERA_KEYS.some(
				(key) =>
					targets[key] !== undefined && !sameCamera(key, targets[key], readCamera(instance, key))
			);
			// Where the map already is, nothing moves, unless a move of this
			// component's is under way that this one has to stop.
			if (!away && !commanded) {
				targets = {};
				return;
			}

			const options: CameraOptions = { ...targets };
			commanding = true;
			try {
				if (cameraMode === 'jump') instance.jumpTo(options);
				else if (cameraMode === 'fly') instance.flyTo(options);
				else instance.easeTo(options);
			} finally {
				commanding = false;
			}
			// A jump, or a move that reduced motion made instant, has ended already.
			commanded = instance.isMoving();
			if (!commanded) targets = {};
		});
	});

	/**
	 * The padding this component set on the map, which unsetting the prop
	 * takes back. A copy, so that an object changed in place and passed again
	 * still differs from it.
	 */
	let padded: { instance: MapLibreMap; padding: PaddingOptions } | null = null;

	// Compared by value: `setPadding` stops a camera move in flight, and an
	// equal padding is read again whenever a spread props object is replaced.
	$effect(() => {
		const instance = map;
		const next = padding;
		if (!instance) return;

		untrack(() => {
			const current = padded?.instance === instance ? padded.padding : undefined;
			if (next !== undefined) {
				if (current !== undefined && deepEqual(current, next)) return;
				padded = { instance, padding: { ...next } };
				instance.setPadding(next);
			} else if (current !== undefined) {
				padded = null;
				instance.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
			}
		});
	});

	// Before 6.15 MapLibre's `dragRotate.enable` takes no options and drops
	// them: the handler turns on with its defaults.
	const dragRotateTakesOptions = maplibreAtLeast(getVersion(), 6, 15);

	// Gesture handlers are imperative objects rather than style state, so they
	// are compared against their live enabled flag; only the options they were
	// last turned on with are kept, which MapLibre does not hand back.
	$effect(() => {
		const instance = map;
		const requested = interactions;
		if (!instance || !requested) return;

		untrack(() => {
			if (handled?.instance !== instance) return;
			const { state } = handled;

			for (const change of planInteractionChanges(
				readInteractionState(instance),
				requested,
				state
			)) {
				// The handlers share `enable`/`disable` but not their option types,
				// so the union is widened at this single call site.
				const handler = instance[change.name] as unknown as {
					enable(options?: object): void;
					disable(): void;
				};
				if (!change.enabled) {
					handler.disable();
					continue;
				}
				if (change.name === 'dragRotate' && change.options && !dragRotateTakesOptions) {
					report(
						new Error(
							`[maplibrex] interactions.dragRotate takes options from maplibre-gl 6.15; ` +
								`${getVersion()} turns it on with its defaults.`
						)
					);
				}
				if (change.restart) handler.disable();
				handler.enable(change.options);
				state.applied = { ...state.applied, [change.name]: change.options };
			}
		});
	});

	// MapLibre makes its canvas the focusable element, a region it names from
	// its locale, and leaves the container alone. A name on the container,
	// which has no role, names nothing; with a role it is a second region
	// around the first; and focus lands on the canvas either way. So the
	// props replace what MapLibre put on the canvas.
	$effect(() => {
		const instance = map;
		const next = {
			'aria-label': ariaLabel,
			'aria-labelledby': ariaLabelledby,
			'aria-describedby': ariaDescribedby,
			role
		};
		if (!instance) return;

		untrack(() => applyAttributes(instance.getCanvas(), next));
	});

	// MapLibre keeps classes of its own on the container, `maplibregl-map`
	// and others while a control or a handler needs them, which a `class`
	// written by Svelte would replace on every change. So `class` is rendered
	// once, with the markup, on the server too, where hydration finds it, and
	// a change after that adds and removes the app's classes one by one.
	function classNames(value: string | undefined): string[] {
		return (value ?? '').split(/\s+/).filter(Boolean);
	}
	const initialClass = untrack(() => className);
	let appliedClasses = classNames(initialClass);

	$effect(() => {
		const element = container;
		const next = classNames(className);
		if (!element) return;

		untrack(() => {
			for (const name of appliedClasses) {
				if (!next.includes(name)) element.classList.remove(name);
			}
			// Only what is missing, so a container hydrated with these classes
			// is not written to at all.
			for (const name of next) {
				if (!element.classList.contains(name)) element.classList.add(name);
			}
			appliedClasses = next;
		});
	});

	bindEvents(
		() => map,
		() => events
	);
</script>

<div
	bind:this={container}
	class={['maplibrex-map', initialClass]}
	style={containerStyle}
	data-maplibrex="map"
>
	{#if failure && fallback}
		{@render fallback({ error: failure })}
	{/if}
</div>

{#if map}
	{@render children?.({ map })}
{/if}

<style>
	/* Fills its parent by default: a map with no height renders nothing, and
	   that is the single most common first-run surprise. */
	.maplibrex-map {
		position: relative;
		width: 100%;
		height: 100%;
	}
</style>
