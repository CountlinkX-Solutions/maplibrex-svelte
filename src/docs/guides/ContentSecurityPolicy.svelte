<script lang="ts">
	import { resolve } from '$app/paths';
	import CodeBlock from '../ui/CodeBlock.svelte';

	const README = 'https://github.com/CountlinkX-Solutions/maplibrex-svelte#attribution-html';

	const policy = `default-src 'self';
worker-src 'self';
img-src 'self' data:;
connect-src 'self' https://tiles.example.com;
style-src 'self'`;

	const trusted = `// src/lib/map-setup.ts
import { setTrustedTypesPolicy, setWorkerUrl, type TrustedTypesPolicy } from 'maplibre-gl';
import { workerUrl } from 'virtual:maplibrex-svelte/worker';

// TypeScript's own DOM types do not declare Trusted Types.
declare const trustedTypes:
  | { createPolicy(name: string, rules: TrustedTypesPolicy): TrustedTypesPolicy }
  | undefined;

/** Call before the first map is created, as from the root layout. */
export function setUpMapLibre(): void {
  setWorkerUrl(workerUrl);
  if (typeof trustedTypes === 'undefined') return;

  setTrustedTypesPolicy(
    trustedTypes.createPolicy('maplibre', {
      // Attribution HTML, which MapLibre parses and then cuts down to its allow list.
      createHTML: (html) => html,
      // The worker's URL: the one the Vite plugin serves, on this origin.
      createScriptURL: (url) => {
        if (new URL(url, location.href).origin !== location.origin) {
          throw new TypeError(\`Blocked a worker from \${url}\`);
        }
        return url;
      }
    })
  );
}`;
</script>

<p>
	The library works under a strict policy. It writes no inline <code>style</code> attribute and no inline
	script, and its one CSS rule, which sizes the map container, is ordinary component CSS that a production
	build puts in a stylesheet. What a policy has to allow comes from MapLibre and from your own markup.
</p>

<h2 id="directives">What MapLibre needs</h2>
<p>Read from the source of maplibre-gl 6.10, 6.19 and 6.20:</p>

<table>
	<thead>
		<tr><th scope="col">Directive</th><th scope="col">Why</th></tr>
	</thead>
	<tbody>
		<tr>
			<td><code>worker-src 'self'</code></td>
			<td>
				The worker, which the <a href={resolve('/guides/[slug]', { slug: 'setup' })}>Vite plugin</a>
				serves from your origin. A worker URL on another origin makes MapLibre start the worker from a
				<code>blob:</code> URL, which needs <code>worker-src blob:</code>.
			</td>
		</tr>
		<tr>
			<td><code>img-src data:</code></td>
			<td>
				<code>maplibre-gl.css</code> draws the control icons as <code>data:</code> SVG images. With
				<code>refreshExpiredTiles: false</code> in <code>options</code>, raster tiles load as images
				too, so their hosts need <code>img-src</code>.
			</td>
		</tr>
		<tr>
			<td><code>connect-src</code></td>
			<td>Every host the style, tiles, sprites and glyphs come from: MapLibre fetches them.</td>
		</tr>
		<tr>
			<td><code>style-src 'self'</code></td>
			<td>
				<code>maplibre-gl.css</code> and your component CSS. The positions MapLibre gives markers
				and popups are set from script, through <code>element.style</code>, which
				<code>style-src</code> does not restrict.
			</td>
		</tr>
		<tr>
			<td><code>media-src</code></td>
			<td>The hosts of the videos of a <code>&lt;VideoSource&gt;</code>.</td>
		</tr>
	</tbody>
</table>

<p>Put together, for tiles from one host:</p>

<CodeBlock code={policy} language="csp" />

<p>
	In SvelteKit, give the directives to <code>kit.csp</code> in <code>svelte.config.js</code>:
	SvelteKit adds the nonces or hashes its own inline script and styles need.
</p>

<h2 id="your-markup">In your own markup</h2>
<ul>
	<li>
		The <code>style</code> prop of <code>&lt;MapLibre&gt;</code> is a <code>style</code> attribute
		in the server's HTML. Under a strict <code>style-src</code>, size the map with
		<code>class</code> instead.
	</li>
	<li>
		<code>vite dev</code> adds CSS through <code>&lt;style&gt;</code> elements, so try a strict policy
		against a production build.
	</li>
</ul>

<h2 id="attribution">Attribution</h2>
<p>
	MapLibre writes the attribution of each source the map draws, and the <code
		>customAttribution</code
	>
	of
	<code>&lt;AttributionControl&gt;</code>, as HTML, after sanitising it with an allow list: the
	<a href={README}>Attribution HTML</a> section of the README lists what it lets through. The
	library requires maplibre-gl 6.11.1 or later because 6.10.0 and 6.11.0 sanitise attributions with
	a block list instead, which lets markup in them run script. 6.20 also closes a way around the
	allow list in browsers where a form can hide the <code>body</code> of the document MapLibre parses
	the HTML into; Chromium is not one. A
	<code>script-src</code> without <code>'unsafe-inline'</code> stops inline event handlers and
	<code>javascript:</code> URLs from running. For credits from data you do not control, use
	<code>customAttributionText</code> on
	<a href={resolve('/docs/[slug]', { slug: 'attribution-control' })}
		><code>&lt;AttributionControl&gt;</code></a
	>, which shows them as plain text.
</p>

<h2 id="trusted-types">Trusted Types</h2>
<p>
	A page that sends <code>require-trusted-types-for 'script'</code> lets HTML and script URLs into
	the DOM only through a policy. From maplibre-gl 6.19, give MapLibre one with
	<code>setTrustedTypesPolicy</code> before the first map is created. It passes two things through it:
	attribution HTML, which it sanitises after parsing it, and the URL it starts the worker from.
</p>

<CodeBlock code={trusted} language="ts" />

<ul>
	<li>
		Before 6.19 MapLibre takes no policy, yet parses attributions as HTML and starts the worker from
		a plain string; 6.11.1 also writes the popup's close button through <code>innerHTML</code>. Only
		a policy named <code>default</code>, which the browser applies to every such write, lets them
		through.
	</li>
	<li>
		Svelte 5.51 and later create a policy of their own, <code>svelte-trusted-html</code>, for their
		templates. A <code>trusted-types</code> directive that lists policy names needs it beside yours.
	</li>
	<li>The library itself writes no HTML: its components render through Svelte.</li>
</ul>
