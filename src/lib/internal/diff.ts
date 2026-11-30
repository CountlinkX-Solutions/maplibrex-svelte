import { deepEqual } from './deep-equal.js';

export type RecordDiff<TValue> = {
	/** Keys whose value must be pushed to MapLibre, with their new value. */
	changed: Array<[string, TValue]>;
	/** Keys that must be reset to their style default. */
	removed: string[];
};

/**
 * Compares two paint/layout records and returns the minimal set of updates.
 *
 * Recreating a layer to change one paint property throws away its tiles and
 * restarts every transition, so callers push only what actually changed.
 * An explicit `undefined` value counts as a removal, matching the MapLibre
 * setter contract where `undefined` restores the style default.
 */
export function diffRecords<TValue>(
	previous: Record<string, TValue | undefined> | undefined,
	next: Record<string, TValue | undefined> | undefined
): RecordDiff<TValue> {
	const before = previous ?? {};
	const after = next ?? {};
	const changed: Array<[string, TValue]> = [];
	const removed: string[] = [];

	for (const [key, value] of Object.entries(after)) {
		if (value === undefined) {
			if (before[key] !== undefined) removed.push(key);
			continue;
		}
		if (!deepEqual(before[key], value)) changed.push([key, value as TValue]);
	}

	for (const key of Object.keys(before)) {
		if (before[key] !== undefined && !Object.hasOwn(after, key)) removed.push(key);
	}

	return { changed, removed };
}

/**
 * The keys of `written` that `held` does not have, each set to `undefined`.
 *
 * MapLibre's `setLight` and `setSky` change only the keys they are given, so
 * writing back what the style held leaves every key a component added on top
 * of it. Given `undefined`, MapLibre puts a key back to its default.
 */
export function unsetKeys<T extends object>(
	written: T,
	held: T | undefined
): Partial<Record<keyof T, undefined>> {
	return Object.fromEntries(
		Object.keys(written)
			.filter((key) => held === undefined || !Object.hasOwn(held, key))
			.map((key) => [key, undefined])
	) as Partial<Record<keyof T, undefined>>;
}

export type StyleStateWrite<T> = {
	/** What to write as it is, which MapLibre's validation can check. */
	values: Partial<T>;
	/** Keys to put back to MapLibre's default, to write without validation. */
	reset: Partial<Record<keyof T, undefined>> | undefined;
};

/**
 * How `setLight` or `setSky` take `next` over `last`, the value written
 * before, on a style that declares `held`.
 *
 * Both setters change only the keys they are given, so a key the component
 * lets go of, by dropping the prop or by setting it to `undefined`, has to be
 * written too: back to what the style declares, or to `undefined`, which
 * MapLibre resets to its default. Their validation rejects an `undefined`
 * value, and the whole call with it, so those keys are kept apart.
 */
export function planStyleStateWrite<T extends object>(
	next: T,
	last: T | undefined,
	held: T | undefined
): StyleStateWrite<T> {
	const declared: Record<string, unknown> = { ...held };
	const values: Record<string, unknown> = Object.fromEntries(
		Object.entries(next).filter(([, value]) => value !== undefined)
	);
	const reset: Record<string, undefined> = {};

	const { removed } = diffRecords<unknown>(
		last as Record<string, unknown> | undefined,
		next as Record<string, unknown>
	);
	for (const key of removed) {
		if (declared[key] !== undefined) values[key] = declared[key];
		else reset[key] = undefined;
	}

	return {
		values: values as Partial<T>,
		reset: Object.keys(reset).length > 0 ? (reset as StyleStateWrite<T>['reset']) : undefined
	};
}
