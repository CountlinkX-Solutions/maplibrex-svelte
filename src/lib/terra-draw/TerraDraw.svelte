<script lang="ts">
	import type { Map as MapLibreMap } from 'maplibre-gl';
	import { untrack } from 'svelte';
	import {
		TerraDraw as Draw,
		type GeoJSONStoreFeatures,
		type TerraDrawEventListeners
	} from 'terra-draw';
	import { getReporter, getStyleRegistry } from '../context.js';
	import { deepEqual } from '../internal/deep-equal.js';
	import type { DependentRegistration } from '../internal/registry.js';
	import { StyleAwareAdapter, moveAdapterLayers, type AdapterOptions } from './adapter.js';

	type DrawOptions = ConstructorParameters<typeof Draw>[0];
	type Mode = DrawOptions['modes'][number];

	type Props = {
		/**
		 * Terra Draw's modes, made by the app, such as `new TerraDrawPolygonMode()`,
		 * so only the modes it uses are in its bundle. Terra Draw takes a mode
		 * instance once: a new list of instances makes a new Terra Draw, with
		 * the drawings and the mode carried over.
		 */
		modes: Mode[];
		/**
		 * The mode Terra Draw is in, by its name, such as `'polygon'`. Bind it to
		 * follow the changes Terra Draw makes; `'static'`, in which nothing is
		 * drawn, until one is given. A name not in `modes` is reported.
		 */
		mode?: string;
		/**
		 * The drawings: the features in Terra Draw's store, without the guidance
		 * points of a mode and without a drawing in progress. Bound, it follows
		 * every change. A new value replaces the drawings, feature by feature by
		 * id; Terra Draw refuses a feature without a `mode` property naming one
		 * of `modes`, which is reported.
		 */
		features?: GeoJSONStoreFeatures[];
		/**
		 * Draws Terra Draw's layers directly below this layer. Without it, its
		 * place in the markup among the layer components decides, as for a
		 * layer component. Changing it moves them.
		 */
		renderBelowLayerId?: string;
		/**
		 * The options of Terra Draw's MapLibre adapter, such as `prefixId`,
		 * `coordinatePrecision` or `minPixelDragDistance`, read when Terra Draw
		 * is created.
		 */
		adapterOptions?: AdapterOptions;
		/**
		 * The other options of the `TerraDraw` constructor, such as
		 * `idStrategy`, `tracked` or `undoRedo`, read when Terra Draw is created.
		 */
		options?: Omit<DrawOptions, 'adapter' | 'modes'>;
		/** Terra Draw's `change` event: features created, updated or deleted, and styling. */
		onchange?: TerraDrawEventListeners['change'];
		/** Terra Draw's `finish` event: a feature drawn or edited to the end. */
		onfinish?: TerraDrawEventListeners['finish'];
		/** Terra Draw's `select` event, in a select mode. */
		onselect?: TerraDrawEventListeners['select'];
		/** Terra Draw's `deselect` event, in a select mode. */
		ondeselect?: TerraDrawEventListeners['deselect'];
		/**
		 * Read-only binding to the `TerraDraw` instance, for the rest of its API.
		 * `null` until the map has loaded, and once the component unmounts.
		 */
		draw?: Draw | null;
	};

	let {
		modes,
		mode = $bindable(),
		features = $bindable(),
		renderBelowLayerId,
		adapterOptions,
		options,
		onchange,
		onfinish,
		onselect,
		ondeselect,
		// Written for the parent to read through `bind:`, and never read here.
		/* eslint-disable no-useless-assignment */
		draw = $bindable(null)
		/* eslint-enable no-useless-assignment */
	}: Props = $props();

	const registry = getStyleRegistry();
	const report = getReporter();

	/**
	 * Marks a feature in Terra Draw's store that is no drawing of its own: the
	 * points a mode shows while drawing or editing one. A drawing in progress
	 * carries `currentlyDrawing` instead.
	 */
	const GUIDANCE = [
		'midPoint',
		'selectionPoint',
		'coordinatePoint',
		'snappingPoint',
		'closingPoint'
	];

	/** Terra Draw on the map, and what it was made with. */
	type Current = {
		instance: Draw;
		adapter: StyleAwareAdapter;
		map: MapLibreMap;
		names: string[];
		/** The map's double-click zoom, which the drawing modes turn off, before Terra Draw started. */
		doubleClickZoom: boolean;
	};

	let current: Current | null = null;
	let registration: DependentRegistration | undefined;
	/** The drawings last written to `features`, to tell the app's writes from these. */
	let published: GeoJSONStoreFeatures[] | undefined;
	/** While the app's features go into the store, whose changes are written back once, after. */
	let applying = false;
	let anchor = $state<HTMLElement>();

	/** The same array while it holds the same mode instances in the same order. */
	let lastModes: Mode[] = [];
	const stableModes = $derived.by(() => {
		const next = [...modes];
		const same =
			next.length === lastModes.length && next.every((entry, index) => entry === lastModes[index]);
		if (!same) lastModes = next;
		return lastModes;
	});

	/**
	 * A plain copy of `features`, read in depth. Typed by hand: inferring the
	 * snapshot of Terra Draw's GeoJSON types is too deep for TypeScript.
	 */
	function snapshotFeatures(): GeoJSONStoreFeatures[] | undefined {
		return $state.snapshot(features as unknown) as GeoJSONStoreFeatures[] | undefined;
	}

	function drawings(all: GeoJSONStoreFeatures[]): GeoJSONStoreFeatures[] {
		return all.filter(
			({ properties }) =>
				!properties.currentlyDrawing && !GUIDANCE.some((key) => properties[key] === true)
		);
	}

	/** Writes the drawings to `features` when they differ from what it last wrote. */
	function publish(target: Current): void {
		const next = drawings(target.instance.getSnapshot());
		if (published && deepEqual(published, next)) return;
		published = structuredClone(next);
		features = next;
	}

	function followMode(target: Current): void {
		const actual = target.instance.getMode();
		if (untrack(() => mode) !== actual) mode = actual;
	}

	function applyMode(target: Current, next: string | undefined): void {
		if (next !== undefined && next !== target.instance.getMode()) {
			if (target.names.includes(next) || next === 'static') {
				target.instance.setMode(next);
			} else {
				report(
					new Error(
						`[maplibrex] <TerraDraw> has no mode "${next}": its modes are ${target.names.join(', ')}.`
					)
				);
			}
		}
		followMode(target);
	}

	/**
	 * Makes the store hold `next`: a drawing whose id is not in it is removed,
	 * one that changed is replaced, and one without an id or with a new id is
	 * added. What Terra Draw refuses is reported and left out.
	 */
	function applyFeatures(target: Current, next: GeoJSONStoreFeatures[] | undefined): void {
		const wanted = next ?? [];
		const held = drawings(target.instance.getSnapshot());
		const heldById = new Map(held.map((feature) => [feature.id, feature]));
		const wantedById = new Map(
			wanted.filter(({ id }) => id !== undefined).map((feature) => [feature.id, feature])
		);

		const removed = held
			.filter((feature) => !deepEqual(wantedById.get(feature.id), feature))
			.map(({ id }) => id!);
		const added = wanted.filter(
			(feature) => feature.id === undefined || !deepEqual(heldById.get(feature.id), feature)
		);

		applying = true;
		try {
			if (removed.length > 0) target.instance.removeFeatures(removed);
			for (const result of target.instance.addFeatures(added)) {
				if (result.valid) continue;
				const given = result.id !== undefined && wantedById.has(result.id);
				report(
					new Error(
						`[maplibrex] Terra Draw refused ${given ? `feature "${result.id}"` : 'a feature without an id'}: ` +
							`${result.reason ?? 'it is not valid'}.`
					)
				);
			}
		} finally {
			applying = false;
		}
	}

	/** Creates Terra Draw on `map` and starts it from the props. */
	function start(map: MapLibreMap, list: Mode[]): Current {
		const doubleClickZoom = map.doubleClickZoom.isEnabled();
		const adapter = new StyleAwareAdapter(map, adapterOptions);
		const instance = new Draw({ ...options, adapter, modes: list });
		const target: Current = {
			instance,
			adapter,
			map,
			names: list.map((entry) => entry.mode),
			doubleClickZoom
		};

		instance.on('change', (ids, type, changeContext) => {
			if (current === target && !applying && type !== 'styling') publish(target);
			onchange?.(ids, type, changeContext);
		});
		instance.on('finish', (id, finishContext) => onfinish?.(id, finishContext));
		instance.on('select', (id) => {
			if (current === target) followMode(target);
			onselect?.(id);
		});
		instance.on('deselect', (id) => ondeselect?.(id));

		instance.start();
		current = target;
		published = undefined;
		applyFeatures(target, snapshotFeatures());
		publish(target);
		applyMode(target, mode);
		draw = instance;
		return target;
	}

	/**
	 * Stops Terra Draw, which takes its layers and sources out of the style,
	 * its listeners off the canvas, and empties its store without a change
	 * event, so `features` keeps the drawings.
	 */
	function stop(target: Current): void {
		try {
			target.instance.stop();
			if (target.doubleClickZoom) target.map.doubleClickZoom.enable();
		} catch (error) {
			report(error instanceof Error ? error : new Error(String(error)));
		}
		if (current !== target) return;
		current = null;
		published = undefined;
		draw = null;
	}

	// Placed through the style registry like a layer component, by its place in
	// the markup or below `renderBelowLayerId`, its five layers as one. The
	// registry applies it once the map has loaded, which creates Terra Draw,
	// and again after every style swap, which puts back what the swap dropped.
	// The server runs no effect, and renders no anchor inside `<MapLibre>`.
	$effect(() => {
		const element = anchor;
		const list = stableModes;
		if (!element) return;

		const taken = list.find((entry) => entry.state !== 'unregistered');
		if (taken) {
			report(
				new Error(
					`[maplibrex] <TerraDraw> was given the mode "${taken.mode}", which an earlier Terra Draw took. ` +
						'Terra Draw takes a mode once: create the modes anew for each <TerraDraw> that mounts.'
				)
			);
			return;
		}

		const prefix = untrack(() => adapterOptions?.prefixId) ?? 'td';
		const bottom = `${prefix}-polygon`;
		let made: Current | null = null;

		const handle = registry.addDependent({
			source: undefined,
			layer: { id: bottom, anchor: element, beforeId: untrack(() => renderBelowLayerId) },
			apply: (map, beforeId) => {
				if (made) made.adapter.restore(made.instance.getSnapshot());
				else made = start(map, list);
				moveAdapterLayers(map, prefix, beforeId);
				return map.getLayer(bottom) !== undefined;
			},
			move: (map, beforeId) => moveAdapterLayers(map, prefix, beforeId),
			unapply: () => {
				if (made) stop(made);
			}
		});
		registration = handle;

		return () => {
			handle.unregister();
			if (registration === handle) registration = undefined;
			// Also when the style was not usable, so the registry did not unapply it.
			if (made) stop(made);
		};
	});

	$effect(() => {
		const target = renderBelowLayerId;
		untrack(() => registration?.setBeforeId(target));
	});

	$effect(() => {
		const next = mode;
		untrack(() => {
			if (current) applyMode(current, next);
		});
	});

	// A new value from the app, read in depth so that one changed in place
	// counts. What this component wrote itself compares equal and is skipped.
	// The store's drawings are written back even when they did not change, so
	// that a refused feature leaves the binding too.
	$effect(() => {
		const next = snapshotFeatures();
		untrack(() => {
			const target = current;
			if (!target || deepEqual(next ?? [], published ?? [])) return;
			applyFeatures(target, next);
			published = undefined;
			publish(target);
		});
	});
</script>

<!-- Marks Terra Draw's place in the markup among the layers. `hidden`, not
     styled inline: a strict CSP blocks style attributes. -->
<div bind:this={anchor} hidden aria-hidden="true" data-maplibrex="layer"></div>
