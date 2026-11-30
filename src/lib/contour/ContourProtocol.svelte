<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { getReporter } from '../context.js';
	import { stableKey } from '../internal/stable-key.js';
	import {
		claimDemSource,
		type ContourOptions,
		type DemEncoding,
		type DemSourceClaim,
		type DemSourceOptions
	} from './shared.js';

	type Props = {
		/**
		 * The DEM tiles, a URL with `{z}`, `{x}` and `{y}` placeholders. A
		 * relative URL is resolved against the page. Changing it, or any other
		 * DEM option from `encoding` to `timeoutMs`, makes a new DEM source,
		 * with new URLs.
		 */
		url: string;
		/** How the tiles store elevation. @defaultValue 'terrarium' */
		encoding?: DemEncoding;
		/** The highest zoom the DEM tiles exist at; contours above it are drawn from it. */
		maxzoom: number;
		/**
		 * The lowest zoom `sparse` falls back to. maplibre-contour 0.2.0 or
		 * later. @defaultValue 0
		 */
		minzoom?: number;
		/**
		 * For a tileset that leaves out higher zooms where it has no data: a
		 * contour tile whose DEM tile is answered with a 404 is drawn from the
		 * closest lower zoom that has it. maplibre-contour 0.2.0 or later.
		 * @defaultValue false
		 */
		sparse?: boolean;
		/**
		 * Fetches, decodes and draws in maplibre-contour's web worker, which
		 * keeps the page responsive. The worker starts from a `blob:` URL, so a
		 * Content-Security-Policy must allow `worker-src blob:`; set it to
		 * `false` to do the work on the page instead. @defaultValue true
		 */
		worker?: boolean;
		/** How many DEM and contour tiles the source keeps. @defaultValue 100 */
		cacheSize?: number;
		/** How long a DEM tile request may take. @defaultValue 10000 */
		timeoutMs?: number;
		/**
		 * From zoom to the distances between lines at that zoom and above,
		 * `[minor, major]` or more, in the unit of `multiplier`: `{ 11: [200, 1000],
		 * 13: [50, 250] }`. A line's level is the highest index whose distance
		 * its elevation is a multiple of.
		 */
		thresholds: ContourOptions['thresholds'];
		/** Scales metres to another unit, such as 3.28084 for feet. @defaultValue 1 */
		multiplier?: number;
		/**
		 * Draws a contour tile from the DEM tile this many zooms lower, which
		 * needs fewer neighbouring tiles and suits 512-pixel DEM tiles.
		 * @defaultValue 0
		 */
		overzoom?: number;
		/** The property that holds a line's elevation. @defaultValue 'ele' */
		elevationKey?: string;
		/** The property that holds a line's level. @defaultValue 'level' */
		levelKey?: string;
		/** The layer of the contour tiles, a layer's `sourceLayer`. @defaultValue 'contours' */
		contourLayer?: string;
		/** The grid of the contour tiles. @defaultValue 4096 */
		extent?: number;
		/** How far, in pixels, lines reach into the neighbouring tile. @defaultValue 1 */
		buffer?: number;
		/** When drawing above `maxzoom`, subsamples the DEM up to at least this size. */
		subsampleBelow?: number;
		/**
		 * The sources that read the tiles: `demUrl` for a raster-dem source,
		 * such as one for hillshade or terrain, and `contourUrl` for a vector
		 * source, each its tile URL. Rendered once the DEM source exists, which
		 * is never on the server.
		 */
		children: Snippet<[{ demUrl: string; contourUrl: string }]>;
	};

	let {
		url,
		encoding,
		maxzoom,
		minzoom,
		sparse,
		worker,
		cacheSize,
		timeoutMs,
		thresholds,
		multiplier,
		overzoom,
		elevationKey,
		levelKey,
		contourLayer,
		extent,
		buffer,
		subsampleBelow,
		children
	}: Props = $props();

	// A scheme another handler holds is reported inside <MapLibre> to the
	// map's onerror, and above it to the console.
	const report = getReporter();

	const demOptions: DemSourceOptions = $derived({
		url,
		encoding,
		maxzoom,
		minzoom,
		sparse,
		worker,
		cacheSize,
		timeoutMs
	});
	// Compared by value: equal options passed again keep the DEM source.
	const demKey = $derived(stableKey(demOptions));

	let claim = $state.raw<DemSourceClaim | undefined>();

	// DEM sources are shared by every instance with the same DEM options, on
	// every map: the first registers its schemes, the last to go removes them.
	// The server runs no effect, so it never creates one, and the children,
	// which need its URLs, render in the browser only.
	$effect(() => {
		void demKey;
		const current = claimDemSource(
			untrack(() => demOptions),
			report
		);
		claim = current;
		return () => current.release();
	});

	// The contour options travel in the URL, so a change gives a new URL,
	// which MapLibre fetches anew, and the DEM source keeps its tiles.
	const contourUrl = $derived(
		claim?.contourUrl({
			thresholds,
			multiplier,
			overzoom,
			elevationKey,
			levelKey,
			contourLayer,
			extent,
			buffer,
			subsampleBelow
		})
	);
</script>

{#if claim && contourUrl}
	{@render children({ demUrl: claim.demUrl, contourUrl })}
{/if}
