<script lang="ts">
	import { resolve } from '$app/paths';
	import CodeBlock from '../ui/CodeBlock.svelte';

	// Split so the literals never contain a real closing script tag or a style
	// tag, which the Svelte parser and its preprocessors would act on.
	const CLOSE_SCRIPT = '<' + '/script>';
	const OPEN_STYLE = '<' + 'style>';
	const CLOSE_STYLE = '<' + '/style>';

	const serverHtml = `<!-- <MapLibre mapStyle={style} class="shop-map" style="height: 300px">, on the server -->
<div class="maplibrex-map shop-map svelte-…" style="height: 300px" data-maplibrex="map"></div>`;

	const placeholder = `<script lang="ts">
  import { MapLibre, type MapStatus } from 'maplibrex-svelte';

  let status = $state<MapStatus>('loading');
  let ready = $state(false);
${CLOSE_SCRIPT}

<div class="map">
  <MapLibre mapStyle="https://example.com/style.json" bind:status bind:ready />

  <!-- In the server's HTML, and until the first style shows or the map fails. -->
  {#if !ready && status !== 'error'}
    <p class="placeholder">Loading the map…</p>
  {/if}
</div>

${OPEN_STYLE}
  .map {
    position: relative;
    height: 400px;
  }

  .placeholder {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
  }
${CLOSE_STYLE}`;
</script>

<p>
	A page with a map renders on the server and prerenders like any other page. The server writes the
	map's container and nothing else; the map is created in the browser, once the page is there, and
	everything inside <code>&lt;MapLibre&gt;</code> follows it.
</p>

<h2 id="what-renders">What the server renders</h2>
<p>
	<code>&lt;MapLibre&gt;</code> renders one empty element, with your <code>class</code> and
	<code>style</code> on it:
</p>

<CodeBlock code={serverHtml} language="html" />

<ul>
	<li>
		The map is created in an effect, which the server never runs, so no MapLibre call is made there.
		Importing the library and <code>maplibre-gl</code> on the server is harmless: every page of this site,
		live maps included, is prerendered.
	</li>
	<li>
		What you nest in <code>&lt;MapLibre&gt;</code>, sources, layers, controls, markers and popups,
		renders once the map exists, so it adds nothing to the HTML.
	</li>
	<li>
		The ARIA props go to MapLibre's canvas, so they appear once the map is created, not in the
		server's HTML.
	</li>
	<li>
		The bindings hold their starting values: <code>status</code> is <code>'loading'</code>,
		<code>ready</code> is <code>false</code>, <code>map</code>, <code>error</code> and
		<code>visibleBounds</code> are <code>null</code>, and the camera props are what you passed.
	</li>
	<li>
		The <code>fallback</code> snippet is never in the server's HTML: whether the browser can draw the
		map is known only when the map is created.
	</li>
</ul>

<h2 id="layout-shift">No layout shift</h2>
<p>
	The container fills its parent, by a rule in the library's component CSS, which ships with the
	page's stylesheet. Give the parent its final height in CSS, and the server's HTML takes the same
	space as the map that replaces it. A placeholder shown while <code>ready</code> is
	<code>false</code> is in the server's HTML too:
</p>

<CodeBlock code={placeholder} />

<p>
	Under a strict Content-Security-Policy, size the map with a class rather than the <code
		>style</code
	>
	prop, which is a <code>style</code> attribute in the HTML; the
	<a href={resolve('/guides/[slug]', { slug: 'content-security-policy' })}
		>Content-Security-Policy</a
	>
	guide has the rest.
</p>
