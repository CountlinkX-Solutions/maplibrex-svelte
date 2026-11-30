import type { AddProtocolAction } from 'maplibre-gl';
import mlcontour from 'maplibre-contour';
import { claimProtocol, type ProtocolClaim } from '../internal/protocols.js';

/** How the DEM tiles store elevation in their colour channels. */
export type DemEncoding = 'terrarium' | 'mapbox';

/** The DEM tiles a `DemSource` reads, and how. A change makes another one. */
export type DemSourceOptions = {
	/** DEM tile URL with `{z}`, `{x}` and `{y}` placeholders. */
	url: string;
	encoding?: DemEncoding;
	maxzoom: number;
	/** maplibre-contour 0.2.0 or later. */
	minzoom?: number;
	/** maplibre-contour 0.2.0 or later. */
	sparse?: boolean;
	worker?: boolean;
	cacheSize?: number;
	timeoutMs?: number;
};

/** What a contour tile URL encodes: `GlobalContourTileOptions` of maplibre-contour. */
export type ContourOptions = {
	/** From zoom to the `[minor, major, ...]` distances between lines. */
	thresholds: { [zoom: number]: number | number[] };
	multiplier?: number;
	overzoom?: number;
	elevationKey?: string;
	levelKey?: string;
	contourLayer?: string;
	extent?: number;
	buffer?: number;
	subsampleBelow?: number;
};

/**
 * The parts of maplibre-contour's `DemSource` used here. Its declarations
 * import their own files without extensions, which TypeScript does not
 * follow under `NodeNext` resolution, where the class is typed `any`.
 */
type DemSource = {
	readonly sharedDemProtocolId: string;
	readonly contourProtocolId: string;
	readonly sharedDemProtocolUrl: string;
	readonly sharedDemProtocolV4: AddProtocolAction;
	readonly contourProtocolV4: AddProtocolAction;
	contourProtocolUrl(options: ContourOptions): string;
};

const DemSourceClass = mlcontour.DemSource as new (options: DemSourceOptions) => DemSource;

/** A hold on a shared `DemSource`, given back once with `release`. */
export type DemSourceClaim = {
	/** The DEM tiles through the source's cache: `<scheme>://{z}/{x}/{y}`. */
	readonly demUrl: string;
	/** The URL of contour tiles drawn with `options`, which it encodes. */
	contourUrl(options: ContourOptions): string;
	release(): void;
};

type Entry = { source: DemSource; claims: number; schemes: ProtocolClaim[] };

const entries = new Map<string, Entry>();

/**
 * `url` resolved against `base`, the page, with its placeholders left as
 * they are. maplibre-contour's worker runs from a `blob:` URL, against which
 * a relative URL resolves to nothing.
 */
export function absoluteTileUrl(url: string, base: string): string {
	return new URL(url, base).href.replace(/%7B([xyz])%7D/gi, '{$1}');
}

/**
 * The options with every unset one at maplibre-contour's default, so that
 * leaving one out and giving its default share a `DemSource`.
 */
function normalize(options: DemSourceOptions): Required<DemSourceOptions> {
	return {
		url:
			typeof document === 'undefined'
				? options.url
				: absoluteTileUrl(options.url, document.baseURI),
		encoding: options.encoding ?? 'terrarium',
		maxzoom: options.maxzoom,
		minzoom: options.minzoom ?? 0,
		sparse: options.sparse ?? false,
		worker: options.worker ?? true,
		cacheSize: options.cacheSize ?? 100,
		timeoutMs: options.timeoutMs ?? 10_000
	};
}

/** `options` without the keys that are unset, which the URL would carry as text. */
function withoutUnset(options: ContourOptions): ContourOptions {
	return Object.fromEntries(
		Object.entries(options).filter(([, value]) => value !== undefined)
	) as ContourOptions;
}

/**
 * One maplibre-contour `DemSource` per set of DEM options, for every map on
 * the page: the first claim creates it and registers its two schemes, the
 * shared DEM tiles and the contour tiles, and the last release removes them.
 * A source read on the main thread is dropped then, with its cached tiles,
 * and a later claim starts afresh. One read in maplibre-contour's worker is
 * kept, and a later claim registers it again: the worker keeps every source
 * it was given, with its tiles, for the life of the page, so a new one would
 * add a second. A scheme another handler holds is reported through `report`.
 */
export function claimDemSource(
	options: DemSourceOptions,
	report?: (error: Error) => void
): DemSourceClaim {
	const normalized = normalize(options);
	const key = JSON.stringify(normalized);

	let entry = entries.get(key);
	if (!entry) {
		entry = { source: new DemSourceClass(normalized), claims: 0, schemes: [] };
		entries.set(key, entry);
	}
	if (entry.claims === 0) {
		const { source } = entry;
		entry.schemes = [
			claimProtocol(source.sharedDemProtocolId, source.sharedDemProtocolV4, report),
			claimProtocol(source.contourProtocolId, source.contourProtocolV4, report)
		];
	}
	entry.claims += 1;

	const current = entry;
	let released = false;

	return {
		demUrl: current.source.sharedDemProtocolUrl,
		contourUrl: (contour) => current.source.contourProtocolUrl(withoutUnset(contour)),
		release() {
			if (released) return;
			released = true;
			current.claims -= 1;
			if (current.claims > 0) return;

			for (const scheme of current.schemes) scheme.release();
			current.schemes = [];
			if (!normalized.worker) entries.delete(key);
		}
	};
}
