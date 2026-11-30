import type { Map as MapLibreMap } from 'maplibre-gl';
import { deepEqual } from './deep-equal.js';

/**
 * The gesture handlers MapLibre exposes as properties on the map, each with
 * `enable()`, `disable()` and `isEnabled()`. Sorted so that planned changes
 * are applied in a stable order.
 */
export const INTERACTION_NAMES = [
	'boxZoom',
	'cooperativeGestures',
	'doubleClickZoom',
	'dragPan',
	'dragRotate',
	'keyboard',
	'scrollZoom',
	'touchPitch',
	'touchZoomRotate'
] as const;

export type InteractionName = (typeof INTERACTION_NAMES)[number];

/**
 * The options a handler's `enable` takes, read from the installed MapLibre:
 * `{ around: 'center' }` for the zoom handlers, inertia for `dragPan`, and
 * from maplibre-gl 6.15 `{ around, movement }` for `dragRotate`. `never` for
 * a handler whose `enable` takes none.
 */
export type InteractionOptions<K extends InteractionName> = Exclude<
	Parameters<MapLibreMap[K]['enable']>[0],
	boolean | null | undefined
>;

/**
 * What the caller wants: `true` or `false`, or the options to turn a handler
 * on with. An omitted or `undefined` entry means "leave it alone".
 */
export type InteractionRequest = {
	[K in InteractionName]?: boolean | InteractionOptions<K> | undefined;
};

/** Options per handler. */
export type HandlerOptions = Partial<Record<InteractionName, object>>;

/**
 * The options each handler was created with, which `true` stands for, and
 * the ones it was last turned on with, which MapLibre does not hand back.
 */
export type HandlerState = { initial: HandlerOptions; applied: HandlerOptions };

export type InteractionChange =
	| { name: InteractionName; enabled: false }
	| {
			name: InteractionName;
			enabled: true;
			options: object | undefined;
			/**
			 * The handler is on already, with other options: MapLibre skips
			 * `enable` on some handlers that are on, so it goes off first.
			 */
			restart: boolean;
	  };

/**
 * The handler options among the map options, which the map was created with.
 * Only an object is one: `true` turns a handler on with its defaults.
 */
export function handlerOptionsOf(options: Record<string, unknown> | undefined): HandlerOptions {
	const held: HandlerOptions = {};
	for (const name of INTERACTION_NAMES) {
		const value = options?.[name];
		if (typeof value === 'object' && value !== null) held[name] = value;
	}
	return held;
}

/**
 * Works out which handlers actually need toggling, and with which options.
 *
 * Calling `enable()` on an already-enabled handler is not free: MapLibre
 * re-registers DOM listeners, and for the cooperative gestures handler it
 * rebuilds its overlay element. Comparing first keeps a reactive prop from
 * churning the handler on every unrelated render.
 *
 * MapLibre's `enable` drops any option not passed to it, so `true` stands for
 * the options the map was created with, and an object for itself. A handler
 * that is on changes only when those differ from the ones it has.
 */
export function planInteractionChanges(
	current: Partial<Record<InteractionName, boolean>>,
	requested: InteractionRequest | undefined,
	handlers: HandlerState
): InteractionChange[] {
	if (!requested) return [];

	const changes: InteractionChange[] = [];
	for (const name of INTERACTION_NAMES) {
		const want = requested[name];
		const on = current[name];
		if (want === undefined || on === undefined) continue;

		if (want === false) {
			if (on) changes.push({ name, enabled: false });
			continue;
		}
		const options = want === true ? handlers.initial[name] : want;
		if (!on || !deepEqual(options, handlers.applied[name])) {
			changes.push({ name, enabled: true, options, restart: on });
		}
	}
	return changes;
}

/** Reads the live enabled state of every handler on a map. */
export function readInteractionState(map: MapLibreMap): Record<InteractionName, boolean> {
	return Object.fromEntries(
		INTERACTION_NAMES.map((name) => [name, map[name].isEnabled()])
	) as Record<InteractionName, boolean>;
}
