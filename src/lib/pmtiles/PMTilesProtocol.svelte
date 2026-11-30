<script lang="ts">
	import type { PMTiles } from 'pmtiles';
	import type { Snippet } from 'svelte';
	import { getReporter } from '../context.js';
	import { claimPMTiles, type PMTilesClaim } from './shared.js';

	type Props = {
		/**
		 * Archives read through a source of their own instead of a URL fetched
		 * by range: a file the user picked, with pmtiles' `FileSource`, or a
		 * `FetchSource` that sends headers. A source reads each as
		 * `pmtiles://<key>`, the key its source gives: the file name for a
		 * `FileSource`, the URL for a `FetchSource`. They are added when the
		 * component mounts and when the list changes, replace an archive with
		 * the same key, and stay until the last `<PMTilesProtocol>` unmounts.
		 */
		archives?: PMTiles[];
		/** Rendered as is. Sources reading `pmtiles://` need not be nested here. */
		children?: Snippet;
	};

	let { archives = [], children }: Props = $props();

	let claim: PMTilesClaim | undefined;

	// A <Protocol> with another handler for the scheme is reported inside
	// <MapLibre> to the map's onerror, and above it to the console.
	const report = getReporter();

	// One protocol for every map and every instance of this component: the
	// first to mount registers the scheme, the last to unmount removes it.
	// MapLibre looks a scheme up only after awaiting the request's transform,
	// so registering in an effect is early enough for a source or a style in
	// the same update, wherever this component sits. The server runs no
	// effect, so it never creates the protocol.
	$effect(() => {
		const current = claimPMTiles(report);
		claim = current;
		return () => {
			current.release();
			if (claim === current) claim = undefined;
		};
	});

	$effect(() => {
		for (const archive of archives) claim?.protocol.add(archive);
	});
</script>

{@render children?.()}
