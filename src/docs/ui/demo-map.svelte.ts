import type { ErrorEvent, Map as MapLibreMap } from 'maplibre-gl';
import type { MapStatus } from '#lib/index.js';

/**
 * The host of the first `http:` or `https:` URL in `values`, in lower case,
 * or `null`. A URL inside another one counts, as the archive's address in
 * `pmtiles://https://example.com/city.pmtiles`.
 */
export function hostOf(...values: unknown[]): string | null {
	for (const value of values) {
		if (typeof value !== 'string') continue;
		const match = /https?:\/\/([^/\s?#'"`<>()]+)/i.exec(value);
		if (match) return match[1].toLowerCase();
	}
	return null;
}

/** The URLs the source an error event is about was given, when there is one. */
function sourceUrls(event: ErrorEvent): unknown[] {
	const map = event.target as MapLibreMap | undefined;
	const id = (event as { sourceId?: unknown }).sourceId;
	if (!map || typeof id !== 'string') return [];

	const spec = map.getSource(id)?.serialize() as
		{ url?: unknown; urls?: unknown; tiles?: unknown; data?: unknown } | undefined;
	if (!spec) return [];

	const lists = [spec.tiles, spec.urls].flatMap((list) => (Array.isArray(list) ? list : []));
	return [spec.url, spec.data, ...lists];
}

/**
 * What a demo's map reports, for its `<DemoFrame>` to show: bind `status` and
 * `error` of `<MapLibre>` to it and pass it `onerror`, then hand it to the
 * frame as `map`.
 *
 * A failed host is one a request of the map went to and came back from with
 * an error or no answer: the style, a TileJSON, tiles, glyphs, sprites, an
 * image or a video. MapLibre reports no error for a tile answered with a 404,
 * which it draws from a tile of another zoom, so that is not one. Errors
 * that name no host, such as the library's reports about the tree, go to
 * the console only.
 */
export class DemoMapState {
	status = $state<MapStatus>('loading');
	error = $state<Error | null>(null);
	/** Hosts a request of the map failed on, in the order they first failed. */
	failedHosts = $state<string[]>([]);

	onerror = (event: ErrorEvent): void => {
		// A listener stops MapLibre from writing the error to the console itself.
		console.error(event.error);

		const error = event.error as { url?: unknown; message?: unknown } | undefined;
		const host = hostOf(error?.url, error?.message, ...sourceUrls(event));
		if (host && !this.failedHosts.includes(host)) this.failedHosts.push(host);
	};
}

/** "a", "a and b", "a, b and c". */
export function listOf(items: readonly string[]): string {
	if (items.length < 2) return items.join('');
	return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
