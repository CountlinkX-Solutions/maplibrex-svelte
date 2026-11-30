<script lang="ts">
	import { resolve } from '$app/paths';
	import Callout from '../ui/Callout.svelte';

	const page = (slug: string) => resolve('/docs/[slug]', { slug });
	const guide = (slug: string) => resolve('/guides/[slug]', { slug });
</script>

<p>
	Four other libraries come in entries of their own. Each has an import path of its own, and the app
	installs the library it wraps, an optional peer of this package. The main entry,
	<code>maplibrex-svelte</code>, imports none of them, so an app that uses none downloads none; a
	spec checks the import graph of the built package for it. Each entry's page has a live demo.
</p>

<h2 id="pmtiles">PMTiles</h2>
<ul>
	<li>
		<a href={page('pmtiles-protocol')}><code>&lt;PMTilesProtocol&gt;</code></a> from
		<code>maplibrex-svelte/pmtiles</code>.
	</li>
	<li><code>npm install pmtiles</code>: 4.0.0 or a later 4.x.</li>
	<li>
		Style swaps: nothing to put back. The <code>pmtiles://</code> scheme is registered for the page, not
		for a style, and a source that reads it comes back as any source does.
	</li>
	<li>On the server it renders what is nested in it and creates no protocol.</li>
	<li>Content-Security-Policy: the archive's host in <code>connect-src</code>.</li>
</ul>

<h2 id="contour">Contour lines</h2>
<ul>
	<li>
		<a href={page('contour-protocol')}><code>&lt;ContourProtocol&gt;</code></a> from
		<code>maplibrex-svelte/contour</code>.
	</li>
	<li><code>npm install maplibre-contour</code>: 0.1.1 or later, below 1.</li>
	<li>
		Style swaps: its children are source and layer components, which come back as any do. The DEM
		source and its schemes belong to the page, not to a style.
	</li>
	<li>
		Its children never render on the server, nor before the DEM source exists: nest it inside
		<code>&lt;MapLibre&gt;</code>.
	</li>
	<li>
		Content-Security-Policy: maplibre-contour starts its worker from a <code>blob:</code> URL, which
		needs <code>worker-src blob:</code>; or pass <code>worker=&#123;false&#125;</code>.
	</li>
</ul>

<h2 id="deckgl">deck.gl</h2>
<ul>
	<li>
		<a href={page('deck-overlay')}><code>&lt;DeckOverlay&gt;</code></a> from
		<code>maplibrex-svelte/deckgl</code>.
	</li>
	<li>
		<code>npm install @deck.gl/core @deck.gl/maplibre @deck.gl/layers</code>:
		<code>@deck.gl/core</code>
		and <code>@deck.gl/maplibre</code> 9.4.2 or a later 9.x, with every deck.gl package at one version.
	</li>
	<li>
		Style swaps: it draws through one, diffed or rebuilt, overlaid or interleaved; interleaved, the
		deck layers go back below the layers they name.
	</li>
	<li>On the server it renders nothing and creates no overlay.</li>
	<li>Content-Security-Policy: not tried under a strict policy.</li>
</ul>

<h2 id="terra-draw">Terra Draw</h2>
<ul>
	<li>
		<a href={page('terra-draw')}><code>&lt;TerraDraw&gt;</code></a> from
		<code>maplibrex-svelte/terra-draw</code>.
	</li>
	<li>
		<code>npm install terra-draw terra-draw-maplibre-gl-adapter</code>: <code>terra-draw</code> 1.25.0
		or a later 1.x, the adapter 1.2.0 or a later 1.x.
	</li>
	<li>
		Style swaps: the drawings, the selection, the mode and a drawing in progress stay, and its
		layers go back where they were.
	</li>
	<li>On the server it renders nothing and creates no Terra Draw.</li>
	<li>Content-Security-Policy: not tried under a strict policy.</li>
</ul>

<Callout title="Keeping them out of the first download">
	<p>
		The deck.gl and Terra Draw entries import their libraries statically. An app that shows the map
		on one page only can import the entry, and the layers or modes, with <code>import()</code> in
		the component that shows it, as their demos do. The
		<a href={guide('content-security-policy')}>Content-Security-Policy</a> guide has the policy for the
		map itself.
	</p>
</Callout>
