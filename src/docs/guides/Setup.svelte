<script lang="ts">
	import { resolve } from '$app/paths';
	import Callout from '../ui/Callout.svelte';
	import CodeBlock from '../ui/CodeBlock.svelte';
	import {
		install,
		kitConfig,
		kitLayout,
		kitTypes,
		viteConfig,
		viteMain,
		viteTypes,
		firstMap
	} from '../samples/setup.js';
</script>

<p>
	Three steps, the same in SvelteKit and in a Svelte app built with Vite: install the two packages,
	load MapLibre's stylesheet once, and give MapLibre its worker. Skip the last one and a production
	build shows the map and its controls with every source empty.
</p>

<h2 id="install">Install</h2>

<CodeBlock code={install} language="sh" />

<p>
	<code>maplibre-gl</code> and <code>svelte</code> are peer dependencies: the app owns their
	versions, maplibre-gl 6.11.1 or later and Svelte 5.16 or later, so the bundle holds one copy of
	each. <code>vite</code> is an optional one, needed only for the worker plugin, which works with Vite
	5 to 8.
</p>

<h2 id="stylesheet">The stylesheet</h2>
<p>
	Import <code>maplibre-gl/dist/maplibre-gl.css</code> once, where the whole app loads it: the root
	layout in SvelteKit, <code>src/main.ts</code> in a Vite app. Controls, markers and popups are unstyled
	without it.
</p>

<h2 id="worker">The worker</h2>
<p>
	MapLibre parses tiles and GeoJSON in a web worker, which it loads from a URL it builds at run
	time, and no bundler can follow that URL into a build. The plugin from <code
		>maplibrex-svelte/vite</code
	>
	serves the worker in dev and writes it into the build, read from the installed
	<code>maplibre-gl</code>, so the two always match. It hands the worker's URL to the app through
	<code>virtual:maplibrex-svelte/worker</code>: pass it to MapLibre's <code>setWorkerUrl</code>
	before the first map is created.
</p>

<h3>SvelteKit</h3>
<CodeBlock code={kitConfig} language="ts" />
<CodeBlock code={kitLayout} />
<CodeBlock code={kitTypes} language="ts" />

<h3>Vite</h3>
<CodeBlock code={viteConfig} language="ts" />
<CodeBlock code={viteMain} language="ts" />
<CodeBlock code={viteTypes} language="ts" />

<p>
	The reference line types the virtual module. Call <code>setWorkerUrl</code> from code that runs, as
	above, rather than from a module imported only for its side effect, which a build may leave out.
</p>

<h2 id="base-path">Base paths</h2>
<p>
	Nothing to configure. The plugin serves and writes the worker under <code>maplibre/</code> below
	the base Vite builds with, which SvelteKit sets from <code>paths.base</code>, and the URL it hands
	over carries that base, a relative one included. It also carries a <code>?v=</code> query with the maplibre-gl
	version, so a browser never pairs a cached worker with a newer bundle.
</p>

<Callout title="Without Vite">
	<p>
		Copy <code>maplibre-gl-worker.mjs</code> from <code>node_modules/maplibre-gl/dist</code> to a
		directory the app serves, again on every maplibre-gl upgrade, and pass its URL, base path
		included, to <code>setWorkerUrl</code>. Before maplibre-gl 6.13, copy
		<code>maplibre-gl-shared.mjs</code> into the same directory: those workers import it.
	</p>
</Callout>

<h2 id="first-map">A first map</h2>
<p>
	Give the map a height: it fills its parent, and a parent with no height shows nothing. Everything
	nested in <code>&lt;MapLibre&gt;</code> finds the map by itself.
</p>

<CodeBlock code={firstMap} />

<p>
	In SvelteKit this page also renders on the server, which writes the map's empty container; the
	<a href={resolve('/guides/[slug]', { slug: 'server-rendering' })}>Server rendering</a> guide says what
	reaches the HTML.
</p>
