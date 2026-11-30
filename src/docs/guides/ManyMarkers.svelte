<script lang="ts">
	import { resolve } from '$app/paths';
	import CodeBlock from '../ui/CodeBlock.svelte';
	import { featureMarkersExample, layerExample, markersExample } from '../samples/many-markers.js';

	type Cell = [mount: number, camera: number, longFrames: number, longest: number];

	/**
	 * `npm run measure:markers` on the machine named below, median of three
	 * runs. Copied by hand from `src/tests/measure/many-markers.results.md`.
	 */
	const MEASURED: Array<{ points: string; cells: Cell[] }> = [
		{
			points: '100',
			cells: [
				[411, 1000, 0, 17],
				[445, 1068, 0, 17],
				[412, 1067, 0, 17],
				[429, 1067, 0, 17]
			]
		},
		{
			points: '500',
			cells: [
				[597, 1000, 0, 17],
				[593, 1516, 4, 133],
				[494, 1417, 2, 83],
				[596, 1100, 0, 33]
			]
		},
		{
			points: '2,000',
			cells: [
				[5457, 1909, 2, 67],
				[667, 1883, 11, 84],
				[445, 1083, 0, 33],
				[447, 1067, 0, 17]
			]
		},
		{
			points: '10,000',
			cells: [
				[433685, 11201, 59, 417],
				[864, 3787, 19, 233],
				[527, 1168, 0, 33],
				[544, 1083, 0, 17]
			]
		}
	];

	const WAYS = [
		'A Marker per point',
		'FeatureMarkers',
		'FeatureMarkers, clustered',
		'Circle layer'
	];

	const seconds = (ms: number) =>
		ms >= 10_000 ? `${(ms / 1000).toFixed(0)} s` : `${(ms / 1000).toFixed(1)} s`;
</script>

<p>
	There are three ways to put many points on a map. A
	<a href={resolve('/docs/[slug]', { slug: 'marker' })}><code>&lt;Marker&gt;</code></a> per point is
	DOM: any Svelte markup, focusable and styled with CSS, and each one an element the browser moves
	whenever the map moves.
	<a href={resolve('/docs/[slug]', { slug: 'feature-markers' })}
		><code>&lt;FeatureMarkers&gt;</code></a
	>
	is DOM too, but only for the points of a GeoJSON source in view, at most <code>limit</code> of
	them, 500 by default, and for each cluster of a clustered source rather than each point in it. A
	<a href={resolve('/docs/[slug]', { slug: 'circle-layer' })}><code>&lt;CircleLayer&gt;</code></a>
	or
	<a href={resolve('/docs/[slug]', { slug: 'symbol-layer' })}><code>&lt;SymbolLayer&gt;</code></a>
	is drawn by MapLibre with WebGL, with no element per point, and takes clicks and hover through
	<a href={resolve('/docs/[slug]', { slug: 'feature-events' })}
		><code>&lt;FeatureEvents&gt;</code></a
	> and the layer's hover props.
</p>

<h2 id="measured">What was measured</h2>
<p>
	Each way drew the same points, scattered over an 800 × 600 map with a blank style, every one of
	them in view, each marker an 8-pixel dot. <strong>Mount</strong> is the time from rendering the
	map until it is idle with its markers steady for ten frames, which adds about a third of a second
	to each figure. <strong>20 moves</strong> is a fixed sequence of twenty pans and zooms over the
	points, each waited for until the map is idle and two more frames have run, which is when
	<code>&lt;FeatureMarkers&gt;</code> has followed. <strong>Long frames</strong> are the frames of that
	sequence that came over 50 ms after the one before, with the longest in brackets: a visitor sees each
	as a stutter.
</p>

<div class="scroll">
	<table>
		<thead>
			<tr>
				<th scope="col">Points</th>
				<th scope="col">Way</th>
				<th scope="col">Mount</th>
				<th scope="col">20 moves</th>
				<th scope="col">Long frames</th>
			</tr>
		</thead>
		<tbody>
			{#each MEASURED as row (row.points)}
				{#each row.cells as [mount, camera, longFrames, longest], index (index)}
					<tr>
						{#if index === 0}<th scope="rowgroup" rowspan={row.cells.length}>{row.points}</th>{/if}
						<td>{WAYS[index]}</td>
						<td>{seconds(mount)}</td>
						<td>{seconds(camera)}</td>
						<td>{longFrames} ({longest} ms)</td>
					</tr>
				{/each}
			{/each}
		</tbody>
	</table>
</div>

<p>
	Measured on an AMD Ryzen 7 8700F (8 cores, 16 threads), Linux under WSL2, in headless Chromium 151
	with Svelte 5.59.2 and maplibre-gl 6.20.0, the median of three runs. Headless Chromium draws WebGL
	in software, so every frame there takes longer than on a machine with a graphics card, whatever is
	drawn: read the table as the ways compared with one another, not as what a visitor will see.
	Richer marker markup than a dot costs more for both DOM ways. Not measured: Firefox, Safari,
	phones, a basemap, and markers that hold popups.
</p>

<p>
	<code>&lt;FeatureMarkers&gt;</code> with no limit was measured too: 2,000 points took 4.3 s to
	mount and 10 s for the 20 moves, with a frame of 2.2 s; 10,000 took 4.6 minutes to mount and 15
	minutes for the moves. Leave <code>limit</code> alone, or keep it in the hundreds.
</p>

<h2 id="when">When to switch</h2>
<ul>
	<li>
		<strong>Up to a few hundred points</strong>, a <code>&lt;Marker&gt;</code> per point is fine: at
		500 it mounted in 0.6 s and moved without a long frame.
		<code>&lt;FeatureMarkers&gt;</code> gains nothing at this size, and moves less smoothly, since it
		mounts the markers of the points that come into view as the map moves.
	</li>
	<li>
		<strong>From about a thousand points</strong>, a <code>&lt;Marker&gt;</code> per point takes
		longer to mount than the count suggests: 5.5 s for 2,000 and seven minutes for 10,000 here. Put
		the points in a <code>&lt;GeoJSONSource&gt;</code> and use
		<code>&lt;FeatureMarkers&gt;</code>. Clustered, it stayed as quick as a layer, with about 70
		markers in view; unclustered, <code>limit</code> kept the page at 500 markers, but moving the map
		stuttered (19 long frames, up to 233 ms, at 10,000 points).
	</li>
	<li>
		<strong>When every point must show, or the map must move smoothly</strong>, draw the points with
		a circle or symbol layer: its numbers barely moved from 100 points to 10,000, and it never had a
		long frame. Text and icons go in a symbol layer, a click on a point reaches
		<code>&lt;FeatureEvents&gt;</code>, and a
		<a href={resolve('/docs/[slug]', { slug: 'popup' })}><code>&lt;Popup&gt;</code></a> with
		<code>lngLat</code> can show markup for the point clicked.
	</li>
</ul>

<p>
	Why a <code>&lt;Marker&gt;</code> per point grows faster than the count: a CPU profile of 2,000 of them
	spends most of its time in Svelte's runtime, which copies the changes made so far in an update for each
	marker's block that the update reruns. MapLibre's markers made directly mount 5,000 in a quarter of
	a second on the same machine. The table holds for these releases.
</p>

<h2 id="markers">A Marker per point</h2>
<CodeBlock code={markersExample} />

<h2 id="feature-markers">FeatureMarkers on a source</h2>
<p>
	The points become a <code>FeatureCollection</code> whose features have ids, or
	<code>promoteId</code> naming a property that holds one, so that a marker that stays in view is
	moved rather than built anew. <code>cluster</code> on the source gives the
	<code>cluster</code> snippet its clusters, and <code>expand</code> zooms to where one splits, as
	the cluster recipe of the
	<a href={resolve('/guides/[slug]', { slug: 'geojson-data' })}>GeoJSON data guide</a> does:
</p>
<CodeBlock code={featureMarkersExample} />

<h2 id="layer">A layer</h2>
<CodeBlock code={layerExample} />

<h2 id="measure">Measuring again</h2>
<p>
	The measurement is in the repository: <code>npm run measure:markers</code> writes the table to
	<code>src/tests/measure/many-markers.results.md</code>. It is not part of
	<code>npm run test</code>: it took about 80 minutes here, most of it the two rows of 10,000
	markers in the DOM, and needed close to 4 GB of memory at its peak. Run it alone.
</p>

<style>
	.scroll {
		overflow-x: auto;
		margin: 0 0 1.25rem;
	}

	.scroll table {
		margin: 0;
		min-width: 32rem;
	}

	th[scope='rowgroup'] {
		color: var(--text);
		white-space: nowrap;
	}
</style>
