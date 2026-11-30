<script lang="ts">
	import { resolve } from '$app/paths';
	import CodeBlock from '../ui/CodeBlock.svelte';
	import { serverHtml, placeholder } from '../samples/server-rendering.js';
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
