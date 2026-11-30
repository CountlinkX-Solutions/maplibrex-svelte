# maplibrex-svelte

Component-oriented [MapLibre GL JS](https://maplibre.org/) bindings for Svelte 5, written in TypeScript.

**[Documentation and live demos →](https://countlinkx-solutions.github.io/maplibrex-svelte/)** — every component on its own page, with a working map you can drive.

Guides cover what goes beyond one component: [setup](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/setup/), [server rendering](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/server-rendering/), [switching styles](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/switching-styles/), [layer order](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/layer-order/), [errors and fallback](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/errors-and-fallback/), [GeoJSON data](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/geojson-data/), [selecting features](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/selecting-features/), [many markers](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/many-markers/), [integrations](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/integrations/), [accessibility](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/accessibility/), [Content-Security-Policy](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/content-security-policy/), and [migrating](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/migrating/) from the two libraries below.

You describe the map as a component tree. The library keeps that tree and the imperative MapLibre instance in sync — adding, updating in place, and tearing down in the right order.

```svelte
<script lang="ts">
	import 'maplibre-gl/dist/maplibre-gl.css';
	import { MapLibre, NavigationControl, GeoJSONSource, CircleLayer } from 'maplibrex-svelte';

	let zoom = $state(4);

	const cities: GeoJSON.FeatureCollection = {
		type: 'FeatureCollection',
		features: [
			{
				type: 'Feature',
				properties: { name: 'Barcelona' },
				geometry: { type: 'Point', coordinates: [2.17, 41.38] }
			},
			{
				type: 'Feature',
				properties: { name: 'Madrid' },
				geometry: { type: 'Point', coordinates: [-3.7, 40.42] }
			}
		]
	};
</script>

<div style="height: 400px">
	<MapLibre mapStyle="https://demotiles.maplibre.org/style.json" center={[2.17, 41.38]} bind:zoom>
		<NavigationControl />

		<GeoJSONSource id="cities" data={cities}>
			<CircleLayer id="cities-dots" paint={{ 'circle-radius': 6, 'circle-color': '#0f766e' }} />
		</GeoJSONSource>
	</MapLibre>
</div>
```

## Install

```sh
npm install maplibrex-svelte maplibre-gl
```

`maplibre-gl` and `svelte` are peer dependencies. MapLibre is the thing being wrapped, so the consumer owns its version: two copies in one bundle would mean two WebGL contexts and two style stores.

Import the upstream stylesheet once in your app — controls, markers, and popups are unstyled without it:

```ts
import 'maplibre-gl/dist/maplibre-gl.css';
```

## Should you use this?

Two other libraries cover the same ground. Both are mature, and both had releases in November 2026, when this comparison was written:

|                                                                          | maplibre-gl                           | Svelte            | Runtime dependencies                  |
| ------------------------------------------------------------------------ | ------------------------------------- | ----------------- | ------------------------------------- |
| [`svelte-maplibre`](https://www.npmjs.com/package/svelte-maplibre)       | bundled as a direct dependency (`^6`) | 5                 | d3-geo, dequal, just-compare, pmtiles |
| [`svelte-maplibre-gl`](https://www.npmjs.com/package/svelte-maplibre-gl) | peer (`^5.19 \|\| ^6`)                | ≥5                | —                                     |
| this one                                                                 | peer (`^6.11.1`)                      | ≥5.16, runes only | none                                  |

**If you want something proven, use one of those two.** They have real users, real issues filed, and a track record this package does not have yet. This one is before 1.0, and its API still changes between minor releases: the [changelog](CHANGELOG.md) says what each one changed.

It exists for a narrower set of preferences: no runtime dependencies at all, MapLibre 6 and Svelte 5 runes only, event props derived from MapLibre's own event maps rather than enumerated by hand, and updates that are surgical by default — a paint change calls one setter, and recreation happens only where MapLibre exposes no alternative.

## One Vite step you cannot skip

MapLibre v6 loads its web worker from a URL it builds at runtime:

```js
new URL(`./${workerFileName}`, import.meta.url);
```

The template is dynamic, so no bundler can trace it. Vite never copies the worker beside the bundled chunk, and in a **production build** the request 404s. The failure is quiet and easy to misdiagnose: the map loads, the canvas appears, controls work — and every source renders as empty background, because nothing parses tiles or GeoJSON.

### With Vite (recommended)

Add the plugin from `maplibrex-svelte/vite`. It serves the worker in dev and writes it into the build, under `maplibre/` below your app's base path, reading it from the installed `maplibre-gl` so it cannot drift from it. Before `maplibre-gl` 6.13 it also copies `maplibre-gl-shared.mjs`, which those workers import by relative path. From 6.13 the worker is self-contained and the shared file is empty, so it copies the worker alone.

```ts
// vite.config.ts
import { sveltekit } from '@sveltejs/kit/vite';
import { maplibreWorker } from 'maplibrex-svelte/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [maplibreWorker(), sveltekit()]
});
```

The plugin hands the worker's URL to your app through a virtual module. Pass it to `setWorkerUrl` before the first map is created; in SvelteKit, in the root layout:

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
	import { setWorkerUrl } from 'maplibre-gl';
	import { workerUrl } from 'virtual:maplibrex-svelte/worker';

	setWorkerUrl(workerUrl);

	let { children } = $props();
</script>

{@render children()}
```

`workerUrl` includes the base path, and a `?v=` query with the `maplibre-gl` version so that a browser never pairs a cached older worker with a newer bundle. For its type, reference the plugin's client types once, for example on the first line of `src/app.d.ts` (`src/vite-env.d.ts` in a plain Vite app):

```ts
/// <reference types="maplibrex-svelte/vite/client" />
```

`vite` is an optional peer dependency of this package, needed only for this entry. The plugin works with Vite 5 to 8.

### Without the plugin

Without Vite, or to do it by hand, copy `maplibre-gl-worker.mjs` from `node_modules/maplibre-gl/dist` into a directory your app serves, and copy it again whenever you upgrade `maplibre-gl`. Before 6.13, also copy `maplibre-gl-shared.mjs` **into the same directory**: those workers import it by relative path. Then point MapLibre at the copy before the first map is constructed, with your base path in front if the app is not served from the root:

```ts
import { setWorkerUrl } from 'maplibre-gl';

setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
```

Two things that look like fixes but are not: before 6.13, emitting only the worker with a Vite `?url` import leaves its shared chunk missing, and a bare side-effect import of your setup module is legal to tree-shake under a narrow `sideEffects` list. Call `setWorkerUrl` from code that runs, such as the root layout.

## Content-Security-Policy

Since 0.1.1 the library writes no inline `style` attributes: the elements it keeps out of sight until MapLibre takes them over use the `hidden` attribute. Its one CSS rule, which sizes the map container, is ordinary Svelte component CSS and ends up wherever your build puts component styles (a CSS file in a Vite production build).

What MapLibre itself needs, read from the source of `maplibre-gl` 6.10, 6.19 and 6.20:

| Directive           | Why                                                                                                                                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `worker-src 'self'` | The worker, served from your own origin as in the Vite step above. A worker URL on another origin makes MapLibre start it from a `blob:` URL, which needs `worker-src blob:`. |
| `img-src data:`     | `maplibre-gl.css` draws the control icons as `data:` SVG images.                                                                                                              |
| `connect-src`       | Every host your style, tiles, sprites and glyphs come from. MapLibre fetches them.                                                                                            |
| `style-src 'self'`  | `maplibre-gl.css`, served as a stylesheet. Positions MapLibre sets from script, on markers and popups, go through `element.style`, which `style-src` does not restrict.       |

Some setups need more. With `refreshExpiredTiles: false`, raster tiles load through image elements, so their hosts need `img-src`. `<VideoSource>` needs `media-src` for its video hosts.

Three things to check in your own app:

- A `style` prop on `<MapLibre>` is rendered as a `style` attribute in server-rendered HTML. Under a strict `style-src`, size the map with `class` instead.
- `vite dev` injects CSS through `<style>` elements, so test a strict policy against a production build.
- Under Trusted Types (`require-trusted-types-for 'script'`), maplibre-gl 6.19 and later take a policy through `setTrustedTypesPolicy`, which they pass attribution HTML and the worker URL through. Earlier releases take none: they parse attributions as HTML, 6.11.1 also writes the popup close button through `innerHTML`, and they start the worker from a plain string, so only a default policy lets them through. The [Content-Security-Policy guide](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/content-security-policy/) shows a policy.

### Attribution HTML

MapLibre writes the `customAttribution` of `<AttributionControl>`, and the `attribution` of each source the map draws, as HTML. What its sanitiser lets through, from hostile strings run through the control in Chromium on maplibre-gl 6.11.1, 6.19.0 and 6.20.0, which give the same result:

| maplibre-gl      | Removed                                                                                                                                                       | Let through                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 6.11.1 and later | Every element not on the allow list, with everything inside it, and every attribute not on it. An `href` or `src` that is not `http:`, `https:` or `mailto:`. | The elements `a`, `abbr`, `b`, `bdi`, `bdo`, `br`, `cite`, `code`, `del`, `div`, `em`, `i`, `img`, `ins`, `kbd`, `li`, `mark`, `ol`, `p`, `q`, `s`, `samp`, `small`, `span`, `strong`, `sub`, `sup`, `time`, `u`, `ul`, `var` and `wbr`, and the attributes `alt`, `class`, `datetime`, `dir`, `height`, `href`, `hreflang`, `lang`, `referrerpolicy`, `rel`, `role`, `src`, `target`, `title`, `translate`, `type`, `width` and `aria-*`. |

On every release, links to any address and images from any address reach the page, and the viewer's browser requests those images, which tells their server who looked at the map.

The library requires maplibre-gl 6.11.1 or later because 6.10.0 and 6.11.0 sanitise attributions with a block list instead, which lets markup in them run script.

6.20 also closes a way around the allow list. A form named `body`, with form controls named `childNodes` tied to it, makes 6.11.1 and 6.19.0 write those controls and what they hold without sanitising them, so an `onerror` in them runs, in a browser where a form can hide the `body` of the document MapLibre parses the HTML into. 6.20 reads `body` and `childNodes` from the DOM prototypes, which a form cannot hide. Chromium is not such a browser: there that markup is removed on every release from 6.11.1. Other browsers were not checked. `customAttributionText` is escaped first, so it stays text on every release.

## Requirements

|                  |                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| Svelte           | 5.16 or later (runes)                                                                                               |
| MapLibre GL JS   | 6.11.1 or later                                                                                                     |
| TypeScript       | optional, but every component is fully typed                                                                        |
| Vite             | 5 to 8, only for `maplibrex-svelte/vite`                                                                            |
| pmtiles          | 4, only for `maplibrex-svelte/pmtiles`                                                                              |
| maplibre-contour | 0.1.1 or later, only for `maplibrex-svelte/contour`                                                                 |
| deck.gl          | `@deck.gl/core` and `@deck.gl/maplibre` 9.4.2 or a later 9.x, only for `maplibrex-svelte/deckgl`                    |
| Terra Draw       | `terra-draw` 1.25.0 and `terra-draw-maplibre-gl-adapter` 1.2.0 or later 1.x, only for `maplibrex-svelte/terra-draw` |

## Design

Four decisions shape the whole API.

**The component tree is the style tree.** A `<Layer>` nested inside a source component inherits its source id; one elsewhere names it with `source`, and both behave the same. The library adds a layer once its source is in the style, whenever either mounts, and takes it out before its source goes. Layers are drawn in the order they appear in the markup, including layers that mount later inside `{#if}` or `{#each}`, whatever order Svelte mounts them in. `beforeId` overrides the markup for one layer: it goes below the layer it names. If that layer is not in the style, the layer is added on top and moved below its target if a layer component adds it later; the mistake is reported through `onerror` once, unless a layer component with that id is mounted and waiting to be added. Likewise, a layer, terrain or feature state still waiting, once the style has loaded, for a source that no component provides and the style does not have is reported once, and is added if that source appears later.

**Updates are surgical, never destructive.** Changing one paint property calls `setPaintProperty` for that key alone; recreating the layer would drop its tiles and restart every transition. Changing GeoJSON data calls `setData`, cluster options `setClusterOptions`, the `tiles` or `url` of a tile source `setTiles` or `setUrl`, and the corners of an image, video or canvas source `setCoordinates`; recreating the source would take every dependent layer out of the style and back in. Recreation happens only where MapLibre exposes no setter — and where that is the case, it is documented on the component.

**Every MapLibre event is a typed callback prop.** The props are derived from MapLibre's own event maps, so `onmoveend` gets a `MapLibreEvent`, `onclick` on a layer gets a `MapLayerMouseEvent`, and a new upstream event is available without a release here.

**Server rendering is safe.** Importing the library on the server is harmless; the map is only constructed inside `$effect`, which never runs there. The container renders on the server, the map attaches on the client; the [Server rendering guide](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/server-rendering/) says what reaches the HTML.

## Components

### Root

| Component     | Notes                                                                                                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<MapLibre>`  | Creates the map and provides context. `bind:map`, `bind:status`, `bind:error`, `bind:ready`, `bind:center`, `bind:zoom`, `bind:bearing`, `bind:pitch`, `bind:visibleBounds`. |
| `<FitBounds>` | Fits the camera to `bounds` whenever their corners change. Renderless; see [Fitting the camera to data](#fitting-the-camera-to-data).                                        |

Changing `mapStyle` swaps the style in place rather than recreating the map. A swap drops everything added to the previous style, so once the new style is usable the library puts back every source, layer, terrain and feature state in the tree, the layers in markup order above the new style's own, and the other style components apply themselves again.

`padding` insets the viewport, which moves the vanishing point off centre. `interactions` enables and disables gesture handlers at runtime; an omitted key is left alone, so you toggle only what you name:

```svelte
<MapLibre mapStyle={style} interactions={{ scrollZoom: false, dragRotate: allowRotation }} />
```

A handler whose MapLibre `enable` takes options takes them in place of `true`: `scrollZoom`, `touchZoomRotate` and `touchPitch` take `{ around: 'center' }`, `dragPan` its inertia, and from maplibre-gl 6.15 `dragRotate` takes `{ around: 'pointer' }`, which turns and tilts the map around the point under the pointer, or `{ around: 'center', movement }`, which replaces the deprecated `aroundCenter` option. Options are compared by value, and new ones apply to a handler that is on. `true` stands for the options the map was created with in `options`, or MapLibre's defaults, so turning a handler off and on again keeps them, where MapLibre's own `enable` drops them. Before 6.15 `dragRotate` options are reported through `onerror` and the handler turns on with its defaults.

```svelte
<MapLibre mapStyle={style} interactions={{ dragRotate: { around: 'pointer' } }} />
```

The camera limits `minZoom`, `maxZoom`, `minPitch`, `maxPitch`, `maxBounds` and `renderWorldCopies` are props that follow changes. Each calls MapLibre's setter of the same name, such as `setMaxBounds`, only when its value changes, so bounds computed on every update cost nothing while their corners stay the same, and bound camera props end where a new limit puts the camera. Unsetting one goes back to what `options` gave the map, or to MapLibre's default. A `maxBounds` whose longitudes go from `-Infinity` to `Infinity` limits the latitude alone, which MapLibre documents from 6.16:

```svelte
<MapLibre mapStyle={style} bind:zoom minZoom={3} maxZoom={16} maxBounds={region} />
```

`aria-label`, `aria-labelledby`, `aria-describedby` and `role` name and describe the map. They go to MapLibre's canvas, the element that takes keyboard focus, which MapLibre makes a `region` named "Map", and not to the container, which has no role. They follow changes, and unsetting one gives back MapLibre's. `options.locale` translates the names MapLibre gives the map, its markers and its controls. The [Accessibility guide](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/accessibility/) covers the keys the map takes, markers, popups and reduced motion.

```svelte
<h2 id="stores-heading">Stores near you</h2>
<MapLibre mapStyle={style} aria-labelledby="stores-heading" />
```

`options` passes any other `MapOptions` to the MapLibre `Map` constructor. It is read once, when the map is created, and later changes to it have no effect; a camera limit given as a prop wins over the same key in `options`. Use `bind:map` for anything else you need to change at runtime.

`options.transformStyle` shapes every style the map shows, the first one and each `mapStyle` after it, before MapLibre validates it: to hide or recolour layers of a basemap, for instance. It receives the style shown before, or `undefined` for the first style and for one that follows a style that failed to load. Leave out what your components add: the library puts it back after every change, and a source or layer the transform carries over is reported as already there when MapLibre rebuilds the style rather than diffing it. MapLibre takes `transformStyle` as a map option from 6.16; on earlier releases the first style is loaded as it is and transformed once it has loaded.

```svelte
<MapLibre
	{mapStyle}
	options={{
		transformStyle: (previous, next) => ({
			...next,
			layers: next.layers.filter((layer) => !layer.id.startsWith('poi'))
		})
	}}
/>
```

#### Status and errors

`bind:status` says whether the map shows the current `mapStyle`: `'loading'` until the first style is shown and again while a new `mapStyle` loads, `'ready'` once it is shown, and `'error'` when the map could not be created or the current `mapStyle` failed to load. `bind:error` holds the `Error` behind an `'error'` status, and `null` otherwise. `bind:ready` keeps its earlier meaning: it turns `true` at the map's first `load` event, in the same update in which `status` first becomes `'ready'`, and stays `true` while a later style loads or after one fails.

A style URL that cannot be fetched, or a style that does not validate, sets `status` to `'error'`. A tile, sprite, glyph or image that fails does not. Assigning another `mapStyle` loads it as usual, including when the first style failed or has not finished loading.

When the browser cannot provide a WebGL2 context, MapLibre cannot create the map. Nothing is thrown: `status` becomes `'error'`, `error` holds MapLibre's `GPUInitializationError`, and the `fallback` snippet, if you pass one, is rendered inside the map container. Without `fallback` the container stays empty.

```svelte
<script lang="ts">
	import { MapLibre, type MapLibreMap, type MapStatus } from 'maplibrex-svelte';

	let mapStyle = $state('https://example.com/style.json');
	let status = $state<MapStatus>('loading');
	let error = $state<Error | null>(null);
	let map = $state<MapLibreMap | null>(null);
</script>

<MapLibre {mapStyle} bind:status bind:error bind:map>
	{#snippet fallback()}
		<p>This map needs WebGL2, which this browser does not provide.</p>
	{/snippet}
</MapLibre>

{#if status === 'error' && map}
	<p role="alert">The map style could not be loaded: {error?.message}</p>
	<button onclick={() => (mapStyle = 'https://example.com/simple-style.json')}
		>Use the simple style</button
	>
{/if}
```

`onerror` receives the errors MapLibre reports while the map runs, such as a style, tile, sprite or glyph request that fails or a style that does not validate, with the `Error` in `event.error`, and the problems the library finds in the tree, described under [Design](#design). It is also called once when the map cannot be created, with an event the library builds: it has no `target`, since there is no map. Without a handler, all of these are written to the console.

```svelte
<MapLibre mapStyle={style} onerror={(event) => reportMapError(event.error)} />
```

**Move events fire even when nobody has touched the map.** `onmovestart`, `onmove`, `onmoveend` and the matching zoom, rotate and pitch events fire for every camera change, not only for gestures, and some arrive during setup:

- MapLibre jumps to the style's own camera when the style finishes loading, if you gave no `center`, `zoom` or `bounds`. It also fires a move whenever the map container changes size.
- `<MapLibre>` moves the map when you change `padding`, and when `center`, `zoom`, `bearing` or `pitch` disagree with where the map is.
- Your own `jumpTo`, `easeTo`, `flyTo` and `fitBounds` calls fire them too.

To react only to the person using the map, check `event.originalEvent`. Moves started by a gesture (drag, scroll, pinch, keyboard, and the glide after a drag) carry the DOM event that started them. Moves made from code carry none.

```svelte
<MapLibre
	mapStyle={style}
	onmoveend={(event) => {
		if (event.originalEvent) saveView(event.target.getCenter(), event.target.getZoom());
	}}
/>
```

### Controls

`<NavigationControl>`, `<ScaleControl>`, `<GeolocateControl>`, `<FullscreenControl>`, `<AttributionControl>`, `<GlobeControl>`, `<TerrainControl>`, `<LogoControl>`.

Each takes its native options as props plus `position`, and exposes `bind:control` for imperative calls such as `control.trigger()`. Without `position`, a control goes where MapLibre puts it: `<ScaleControl>` and `<LogoControl>` bottom-left, `<AttributionControl>` bottom-right, and the others top-right. Changing `position` moves the control.

`<CustomControl>` puts your own markup in a control slot:

```svelte
<CustomControl position="top-left">
	<button type="button" onclick={() => (zoom = 4)}>Reset zoom</button>
</CustomControl>
```

`<Control>` is the generic escape hatch for any third-party `IControl`. Without `position`, it goes to the corner the control's `getDefaultPosition()` names, or top-right when it has none.

**Attribution is written as HTML.** MapLibre puts the `customAttribution` you give `<AttributionControl>`, and the `attribution` of every source the map draws, into the page as HTML, after sanitising it with an allow list that still lets through links to any address and images from any address; [Attribution HTML](#attribution-html) lists what it lets through. Treat a style you did not write as untrusted HTML.

`customAttributionText` takes credits you do not control and shows them as plain text, on every release: markup in them is escaped, and shows as the characters it is made of. It goes beside `customAttribution`, which stays HTML.

```svelte
<AttributionControl customAttribution={ourLink} customAttributionText={creditsFromData} />
```

MapLibre also adds an attribution control of its own to every map, whether or not you render `<AttributionControl>`. Pass `options={{ attributionControl: false }}` to turn it off, and render `<AttributionControl>` only after doing so, or the map shows two. The attribution of the style's sources has no text option: MapLibre's control collects it from the style's internal state, and only for the sources in use, which no public API reports, so the library cannot escape it or leave it out. With a style from a source you do not trust, turn the default off, leave `<AttributionControl>` out, and show the credits the data requires as ordinary Svelte text, which is escaped:

```svelte
<MapLibre mapStyle={untrustedStyle} options={{ attributionControl: false }}>
	<CustomControl position="bottom-right">
		<small>{credits}</small>
	</CustomControl>
</MapLibre>
```

### Sources

`<GeoJSONSource>`, `<VectorSource>`, `<RasterSource>`, `<RasterDEMSource>`, `<ImageSource>`, `<VideoSource>`, `<CanvasSource>`, and the generic `<Source>` which takes a raw `SourceSpecification`.

`bind:source` on each of them holds MapLibre's source instance, for the calls the components do not cover, such as `getClusterExpansionZoom`. It is typed for the component: `GeoJSONSource` for `<GeoJSONSource>`, `VectorTileSource` for `<VectorSource>`, `RasterTileSource`, `RasterDEMTileSource`, `ImageSource`, `VideoSource` and `CanvasSource` for the others, and whatever you bind for `<Source>`. It is `null` until the source is in the style and whenever it is out of it, as while a rebuilt style loads, and it holds the new instance after a recreate or a style swap. Bind a variable that starts as `null`, and check it before a call.

`<GeoJSONSource>` compares `data` by reference and never walks it, so a large collection costs nothing to compare. **Replace the data to update the map, do not mutate it.** A new object calls `setData`, even when it is equal to the old one. A mutation in place, such as `data.features.push(feature)` on a `$state` object, keeps the reference and never reaches the map. `$state.raw` suits data you replace, because it skips the deep proxy:

```svelte
<script lang="ts">
	let points = $state.raw(initialPoints);

	function add(feature: GeoJSON.Feature) {
		points = { ...points, features: [...points.features, feature] };
	}
</script>

<GeoJSONSource id="points" data={points}>
	<CircleLayer id="points-dots" paint={{ 'circle-radius': 6 }} />
</GeoJSONSource>
```

#### Sending only what changed

For a large collection that changes a few features at a time, MapLibre's `updateData` sends a diff instead of the whole collection. Call it on the instance from `bind:source`. It finds features by id, so every feature needs a unique `id`, or `promoteId` naming a property that holds one; without them MapLibre reports an error through `onerror`. A clustered source takes a diff too.

The library does not see a diff: it changes what the map shows, not `data`. Whenever the library sends `data` again, after you pass a new one, a recreate or a style swap, the map shows `data` as it is then, and a diff that `data` does not hold is gone. `updateGeoJSON(source, data, diff)` keeps the two in step: it sends the diff with `updateData` and, once MapLibre has applied it, applies the same diff to `data` in place, which the library does not send, as it compares by reference. Not before: MapLibre reads the data you passed to tell which tiles the diff touches, and a feature already moved or removed there stays drawn at its old place too. It resolves to `false` and leaves `data` as it was when MapLibre refuses the diff, which reaches `onerror`, and while `bind:source` is `null` it changes `data` alone, which reaches the map when the source is added again. `data` is a `FeatureCollection`.

```svelte
<script lang="ts">
	import type { GeoJSONSource as MapLibreGeoJSONSource } from 'maplibre-gl';
	import { updateGeoJSON } from 'maplibrex-svelte';

	let vehicles = $state.raw(initialVehicles); // every feature has an id
	let source = $state<MapLibreGeoJSONSource | null>(null);

	async function moved(id: number, newGeometry: GeoJSON.Point) {
		await updateGeoJSON(source, vehicles, { update: [{ id, newGeometry }] });
	}
</script>

<GeoJSONSource id="vehicles" data={vehicles} bind:source>
	<CircleLayer id="vehicles-dots" />
</GeoJSONSource>
```

#### Expanding a cluster

A cluster feature carries its `cluster_id` in its properties, and the GeoJSON source answers `getClusterExpansionZoom` for it, the zoom at which the cluster splits. Take the click with `<FeatureEvents>` on the cluster layer, ask the source from `bind:source`, and move the camera through the bound camera props:

```svelte
<script lang="ts">
	import type { GeoJSONSource as MapLibreGeoJSONSource } from 'maplibre-gl';
	import type { Point } from 'geojson';
	import {
		CircleLayer,
		FeatureEvents,
		GeoJSONSource,
		MapLibre,
		type FeatureEvent,
		type LngLatLike
	} from 'maplibrex-svelte';

	let center = $state<LngLatLike>([5, 45]);
	let zoom = $state(3);
	let source = $state<MapLibreGeoJSONSource | null>(null);

	async function expand({ features }: FeatureEvent) {
		const cluster = features[0];
		if (!cluster || !source) return;

		const next = await source.getClusterExpansionZoom(cluster.properties.cluster_id);
		center = (cluster.geometry as Point).coordinates as [number, number];
		zoom = next;
	}
</script>

<MapLibre {mapStyle} bind:center bind:zoom>
	<GeoJSONSource id="places" data={places} cluster bind:source>
		<CircleLayer
			id="clusters"
			filter={['has', 'point_count']}
			paint={{ 'circle-radius': 18 }}
			hoverCursor="pointer"
		/>
		<CircleLayer id="places-dots" filter={['!', ['has', 'point_count']]} />
	</GeoJSONSource>

	<FeatureEvents layers={['clusters']} onclick={expand} />
</MapLibre>
```

Both camera props are assigned in one update, so the map moves to them in one animation. `getClusterLeaves(clusterId, limit, offset)` lists the points of a cluster, and `getClusterChildren(clusterId)` the clusters and points one zoom in, the same way.

### Layers

`<FillLayer>`, `<LineLayer>`, `<SymbolLayer>`, `<CircleLayer>`, `<HeatmapLayer>`, `<FillExtrusionLayer>`, `<RasterLayer>`, `<HillshadeLayer>`, `<ColorReliefLayer>`, `<BackgroundLayer>`, and the generic `<Layer>`.

`<CustomLayer>` mounts your own WebGL layer — three.js, babylon.js, or raw GL — through MapLibre's `CustomLayerInterface`.

Common props: `id`, `source` (defaults to the enclosing source), `sourceLayer`, `paint`, `layout`, `filter`, `minzoom`, `maxzoom`, `beforeId`, and `visible` as sugar over `layout.visibility`.

`paint` and `layout` are typed with MapLibre's own layer specifications, so the properties MapLibre adds are accepted as they come: `symbol-height-offset` and `symbol-height-anchor` from 6.6, `fill-layer-blend`, `line-layer-blend` and `raster-layer-blend` from 6.18, `oklab()` and `oklch()` colours with `interpolate-oklab` and `interpolate-oklch` from 6.19, and from 6.20 ten more blend modes for those three properties, `difference`, `exclusion`, `soft-light`, `hard-light`, `darken`, `lighten`, `color-dodge`, `color-burn`, `hue` and `saturation`, and a `fill-extrusion-opacity` read from the feature, such as `['get', 'opacity']`. Those types come from `@maplibre/maplibre-gl-style-spec`, which npm can resolve to a newer release than your `maplibre-gl`, and they took a `fill-extrusion-opacity` read from the feature before any `maplibre-gl` release drew one. A release of `maplibre-gl` that does not know a property, or a value such as one of those blend modes, refuses the layer and reports it through `onerror`.

A layer goes where it sits in the markup: below the next layer component after it, or on top of the style when there is none. `beforeId` puts it below the layer it names instead, such as a label layer of the basemap, and changing `beforeId` moves it. To read its position, each layer component renders an empty `hidden` element where it sits, next to the map container rather than inside it.

Layer-scoped events are typed:

```svelte
<CircleLayer
	id="cities-dots"
	paint={{ 'circle-radius': 6 }}
	onclick={(event) => console.log(event.features?.[0]?.properties)}
	onmouseenter={() => (cursor = 'pointer')}
/>
```

A layer event fires only when the layer is hit, so it cannot tell you that the user clicked empty map. [`<FeatureEvents>`](#data) can.

#### Hover

Three props cover what most apps write by hand for hover. `hoverCursor` sets the map's cursor while the pointer is over the layer. `manageHoverState` keeps a `hover` feature state on the feature under the pointer, for paint expressions to read. `bind:hovered` holds that feature:

```svelte
<script lang="ts">
	import type { MapGeoJSONFeature } from 'maplibrex-svelte';

	let hovered = $state<MapGeoJSONFeature | null>(null);
</script>

<GeoJSONSource id="parcels" data={parcels}>
	<FillLayer
		id="parcels-fill"
		paint={{
			'fill-color': '#0d9488',
			'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.9, 0.4]
		}}
		hoverCursor="pointer"
		manageHoverState
		bind:hovered
	/>
</GeoJSONSource>

<p>{hovered ? hovered.properties.name : 'Nothing under the pointer'}</p>
```

The cursor comes back to whatever the canvas had once the pointer is over no such layer. Where layers with a cursor overlap, the top-most one's wins, and when it unmounts under the pointer the one below takes over.

The hover state is the `hover` key alone: a `<FeatureState>` on the same feature, a selection for instance, keeps its own keys. It comes back after a style swap or a source recreate, and two layers of one source, such as a fill and its outline, can both keep it: the feature keeps it while either hovers it. It needs feature ids, or `promoteId` on the source; a feature without one gets no state, and the first such feature is reported through `onerror`.

`hovered` is the top-most feature of the layer under the pointer, or `null`, and is written only when that feature changes, which is told by its id; without ids, every move over the layer writes it. Bind a variable that starts as `null`: a layer whose `hovered` holds `undefined` is not followed, so that layers nobody reads cost nothing.

Hover follows a mouse or a pen: it ends when the pointer leaves the map or a finger touches it, and a tap never starts one, so a touch screen is not left with a cursor, a state or a `hovered` it cannot move off. It works on the layer types whose features MapLibre can query: fill, line, circle, symbol and fill-extrusion. Every layer using these props shares one query of the map per pointer move with every `<FeatureEvents>`; a layer using none of them costs nothing per move.

### Overlays

`<Marker>` renders the default pin. A `content` snippet replaces it with your own markup; anything else nested — a `<Popup>`, for instance — attaches to the marker and leaves the pin alone. With `draggable`, `bind:lngLat` reflects the drag.

```svelte
<Marker lngLat={position}>
	{#snippet content()}
		<div class="chip">Custom</div>
	{/snippet}
</Marker>
```

MapLibre gives a `content` snippet no role, no name and no tab stop. `aria-label`, `role` and `tabindex` put them on the marker element, the default pin or your content, and on a default pin replace the ones MapLibre gives it. With `tabindex`, Enter and Space pressed on the marker do what a click does: they call `onclick`, and open or close a nested `<Popup>`. They are not a click on the map. A marker without `tabindex` stays out of the tab order.

```svelte
<Marker lngLat={store.at} aria-label={store.name} role="button" tabindex={0} onclick={select}>
	{#snippet content()}
		<span class="chip">{store.name}</span>
	{/snippet}
</Marker>
```

`<Popup>` works standalone with `lngLat` and `bind:open`, or nested inside a `<Marker>`, where the marker owns the open/close behaviour:

```svelte
<Marker bind:lngLat={position} draggable>
	<Popup>
		<strong>Drag me</strong>
	</Popup>
</Marker>
```

`<FeatureMarkers>`, nested in a `<GeoJSONSource>`, renders a snippet as a marker for each point of the source in view, and a snippet of its own for each cluster of a clustered source, with `expand` to zoom to where the cluster splits:

```svelte
<GeoJSONSource id="shops" data={shops} cluster>
	<FeatureMarkers>
		{#snippet marker(feature)}
			<span class="chip">{feature.properties.name}</span>
		{/snippet}
		{#snippet cluster(feature, { count, expand })}
			<button type="button" onclick={expand}>{count}</button>
		{/snippet}
	</FeatureMarkers>
</GeoJSONSource>
```

Markers follow the features in view as the map moves: one that stays in view is moved, not built anew, which needs feature ids (or `promoteId`, or a `key` function), and one that leaves is unmounted. At most `limit` markers are shown, 500 by default, those closest to the centre of the map. A feature that is not a point gets none. The source needs no layer of yours: the component adds one that draws nothing, since MapLibre loads no tile of a source no layer draws. `label`, `tabindex` and `onclick` give every marker what they give a `<Marker>`. The [Many markers guide](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/many-markers/) says when to use it rather than a `<Marker>` per point or a layer, with numbers measured on one machine.

### Style state

Terrain, sky, light and projection are properties of the style rather than entries in it. These components apply them on mount and **put back what the style declared** on unmount, read from the style shown at that moment, also after a style swap, so mounting one inside an `{#if}` is a safe way to turn an effect on and off. Like layers, they wait for a style that can take them: one mounted while a new `mapStyle` loads, or after one failed, is applied once a style has loaded, and every one is applied again after a style swap.

```svelte
<RasterDEMSource id="dem" tiles={[demUrl]} encoding="terrarium">
	<Terrain exaggeration={1.5} />
</RasterDEMSource>

<Sky sky-color="#001133" horizon-color="#8899aa" fog-color="#ffffff" />
<Light anchor="map" intensity={0.4} />
<Projection type="globe" />
```

`<Terrain>` inherits its source id from an enclosing `<RasterDEMSource>`, the same way layers do. Changing `exaggeration` updates the terrain in place.

`<Image>` registers an icon for `icon-image` to reference, from a URL or from pixels you already have, and re-registers it after a style swap:

```svelte
<Image id="cat" url="/cat.png" />
<Image id="pulse" image={generatedPixels} pixelRatio={2} sdf />
<Image id="popup-bg" url="/popup.png" stretchX={[[25, 55]]} content={[25, 25, 115, 100]} />
```

`<GlobalState>` turns every prop into a global state property, readable from style expressions through `["global-state", "name"]`:

```svelte
<GlobalState labelSize={14} showBuildings={true} />
```

Its values are set before any layer component that reads them is first drawn, and again after every style swap. The style's own layers are drawn before the map has loaded, with the defaults the style declares, until `<GlobalState>` applies. To start them from other values, pass those as `options.globalState`, which MapLibre takes from 6.14 for every style the map shows; `<GlobalState>` sets its own on top and, when it lets go of a property, goes back to that value:

```svelte
<MapLibre mapStyle={style} options={{ globalState: { showBuildings: false } }}>
	<GlobalState showBuildings={buildingsOn} />
</MapLibre>
```

The style's `font-faces`, from maplibre-gl 6.7, come with each style. To give every style the same ones, add them with `options.transformStyle`.

### Data

`<FeatureState>` makes selection and other state declarative. Mount it while a feature is active; unmounting removes the keys it set, so there is no `setFeatureState` left without its matching `removeFeatureState`. It removes only its own keys, so a selection and the hover state a layer keeps with `manageHoverState` live on the same feature and come and go independently:

```svelte
<GeoJSONSource id="counties" data={counties}>
	{#if selectedId !== null}
		<FeatureState id={selectedId} state={{ selected: true }} />
	{/if}

	<FillLayer
		id="counties-fill"
		paint={{
			'fill-color': [
				'case',
				['boolean', ['feature-state', 'selected'], false],
				'#f59e0b',
				'#0d9488'
			],
			'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 1, 0.4]
		}}
		manageHoverState
	/>
</GeoJSONSource>
```

`<FeatureEvents>` hands a click, or a pointer move, the rendered features under the pointer, top-most first, limited to the `layers` you name, and an empty list when nothing is hit. That is what clearing a selection on a click on empty map needs, with no `bind:map` and no `queryRenderedFeatures`:

```svelte
<FeatureEvents
	layers={['counties-fill']}
	onclick={({ features }) => (selectedId = features[0]?.id ?? null)}
/>
```

For the features inside a box, call `query([corner, corner])` on the instance from `bind:this`, with two screen points such as the `point` of two mouse events: it returns the features of the same layers, and an empty list when nothing is hit. The [Selecting features guide](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/selecting-features/) selects the features inside a box dragged with Shift that way, with no call to MapLibre. The handlers receive `{ event, features }`: `event` is MapLibre's `MapMouseEvent` as it fired, and `features` the `MapGeoJSONFeature`s. Nested inside a layer component, it reads that layer unless you name others. A layer not in the style at the moment is left out rather than reported. However many there are, the map is queried once per pointer event for all of them, and only for the events one of them takes. `onmousemove` is not called for the mouse events a browser emulates after a tap, so a touch screen never sees a hover it cannot end.

`<Protocol>` registers a custom URL scheme — PMTiles, or a transform over an existing endpoint. MapLibre keeps protocols in a global registry, not on the map, so **place it above `<MapLibre>`**: sibling effects run in document order, and the scheme must exist before the map requests anything through it. Instances that claim one name share the scheme until the last of them unmounts; one given a different handler for a name already registered is reported once and waits until no instance holds the first handler.

```svelte
<Protocol name="pmtiles" handler={pmtilesProtocol.tile} />

<MapLibre mapStyle={style}>
	<VectorSource id="tiles" url="pmtiles://https://example.com/tiles.pmtiles" />
</MapLibre>
```

For PMTiles itself, `<PMTilesProtocol>` from `maplibrex-svelte/pmtiles` does this for you, once for every map on the page: see [Integrations](#integrations).

## Two-way camera binding

`bind:center`, `bind:zoom`, `bind:bearing`, and `bind:pitch` are genuinely bidirectional. Panning writes back to your state; assigning to your state moves the map. The loop is broken by comparison, not by a mutex: an update that matches where the map already is does nothing. `cameraMode` picks how prop-driven moves animate — `'jump'`, `'ease'` (default), or `'fly'`.

While the map animates, every frame is written back, so a bound prop always shows where the map is. A value you assign is a target the map keeps moving to until it gets there: assigning `zoom`, then `center` while the map is still zooming, ends at both. A gesture, or a camera call you make on the map, ends the move where it leaves the camera, and the props follow the map from there.

### Fitting the camera to data

`bounds` on `<MapLibre>` is fitted once, when the map is created, in place of `center` and `zoom`, which then hold the fitted camera when bound. For data that arrives after the map, or bounds that change, use `<FitBounds>`:

```svelte
<script lang="ts">
	import { FitBounds, MapLibre, type LngLatBoundsLike } from 'maplibrex-svelte';

	let resultBounds = $state<LngLatBoundsLike>(); // set when the results arrive
	let showAll = $state(0);
</script>

<MapLibre mapStyle={style} center={[0, 20]} zoom={1}>
	<FitBounds bounds={resultBounds} padding={40} maxZoom={12} refit={showAll} />
</MapLibre>

<button onclick={() => (showAll += 1)}>Show all results</button>
```

It fits when it mounts with bounds and whenever their corners change. A new array with the same corners does not fit again; changing `refit` does, for a button that brings the results back after the user has moved the map. Its other props are the options of MapLibre's `fitBounds`, read when it fits. `absolutePadding` frames the bounds within `padding` alone, rather than within `padding` added to the map's own; it needs maplibre-gl 6.12, and on earlier releases the bounds are framed the same way while the map keeps its own padding.

Bound camera props follow the fit and end at the fitted camera. A fit made before the map has loaded goes straight to the bounds. One asked for while the container has no size, in a hidden tab for instance, waits until it has one, and a container shown in the same update as the fit is measured first, so a map that was just shown needs no `map.resize()`.

### Reading what is visible

`bind:visibleBounds` holds the bounds of what the map shows, `[[west, south], [east, north]]`, as `map.getBounds()` reports them. It is written once the map has loaded and again each time a move ends somewhere else, never during the move, so an effect on it loads data once per view. It is `null` until the map has loaded.

```svelte
<script lang="ts">
	import { MapLibre, type LngLatBoundsTuple } from 'maplibrex-svelte';

	let visibleBounds = $state<LngLatBoundsTuple | null>(null);

	$effect(() => {
		if (visibleBounds) loadPlacesWithin(visibleBounds);
	});
</script>

<MapLibre mapStyle={style} bind:visibleBounds />
```

The map follows the size of its container by itself: MapLibre observes it, also when the container is shown after `display: none` or changes size while hidden, so there is no `map.resize()` to call unless you pass `options={{ trackResize: false }}`. What a hidden container does affect is a fit. MapLibre measures a container with no size as 400 by 300 pixels, so `bounds` given to a map created in a hidden tab is fitted for that size; `<FitBounds>` waits for the real one.

## Escape hatches

Nothing here is a wall. `bind:map` gives you the raw `Map`; `getMapContext()` gives it to any descendant component; `<Source>`, `<Layer>`, and `<Control>` take raw MapLibre specifications and instances.

```svelte
<script lang="ts">
	import { getMapContext } from 'maplibrex-svelte';

	const context = getMapContext();

	$effect(() => {
		if (!context.ready) return;
		context.map?.setProjection({ type: 'globe' });
	});
</script>
```

## Integrations

Other libraries come in entries of their own. Each has its own import path and needs its library, which the app installs; the main entry never imports them, so an app that uses none downloads none. The [Integrations guide](https://countlinkx-solutions.github.io/maplibrex-svelte/guides/integrations/) lists, for each, the import path, the install line, the versions, and what it does on a style swap, on the server and under a Content-Security-Policy.

### PMTiles

```sh
npm install pmtiles
```

```svelte
<script lang="ts">
	import { MapLibre, VectorSource } from 'maplibrex-svelte';
	import { PMTilesProtocol } from 'maplibrex-svelte/pmtiles';
</script>

<PMTilesProtocol />

<MapLibre mapStyle={style}>
	<VectorSource id="city" url="pmtiles://https://example.com/city.pmtiles" />
</MapLibre>
```

`<PMTilesProtocol>` registers the `pmtiles://` scheme once for every map on the page, and removes it when the last instance unmounts. The peer is `pmtiles` 4.0.0 or a later 4.x; the archive's host goes in `connect-src` under a Content-Security-Policy. An archive read through a source of its own, such as a file the user picked, goes in `archives`, as `new PMTiles(new FileSource(file))`, and a source reads it as `pmtiles://<file name>`. Its [reference page](https://countlinkx-solutions.github.io/maplibrex-svelte/docs/pmtiles-protocol/) has a live demo.

### Contour lines

```sh
npm install maplibre-contour
```

```svelte
<script lang="ts">
	import {
		HillshadeLayer,
		LineLayer,
		MapLibre,
		RasterDEMSource,
		VectorSource
	} from 'maplibrex-svelte';
	import { ContourProtocol } from 'maplibrex-svelte/contour';
</script>

<MapLibre mapStyle={style}>
	<ContourProtocol
		url="https://example.com/dem/{z}/{x}/{y}.png"
		maxzoom={12}
		thresholds={{ 11: [200, 1000], 13: [50, 250] }}
	>
		{#snippet children({ demUrl, contourUrl })}
			<RasterDEMSource id="dem" tiles={[demUrl]} encoding="terrarium" maxzoom={12}>
				<HillshadeLayer id="hillshade" />
			</RasterDEMSource>
			<VectorSource id="contours" tiles={[contourUrl]} maxzoom={15}>
				<LineLayer id="contour-lines" sourceLayer="contours" />
			</VectorSource>
		{/snippet}
	</ContourProtocol>
</MapLibre>
```

`<ContourProtocol>` draws contour lines in the browser from DEM tiles with [maplibre-contour](https://github.com/onthegomap/maplibre-contour) 0.1.1 or later. It hands its children two tile URLs: `contourUrl` for a vector source of lines, and `demUrl` for a raster-dem source, for hillshade or terrain, that reads the same tiles through the same cache, so each is fetched once. The contour options, from `thresholds` to `contourLayer`, travel in `contourUrl`: changing one gives a new URL, and the DEM tiles stay cached. Instances with the same DEM share one DEM source on every map. The work runs in maplibre-contour's web worker, started from a `blob:` URL; under a Content-Security-Policy without `worker-src blob:`, pass `worker={false}`. Its children render once the DEM source exists, so never on the server. Its [reference page](https://countlinkx-solutions.github.io/maplibrex-svelte/docs/contour-protocol/) has a live demo.

### deck.gl

```sh
npm install @deck.gl/core @deck.gl/maplibre @deck.gl/layers
```

```svelte
<script lang="ts">
	import { ScatterplotLayer } from '@deck.gl/layers';
	import { CircleLayer, GeoJSONSource, MapLibre } from 'maplibrex-svelte';
	import { DeckOverlay } from 'maplibrex-svelte/deckgl';

	const layers = [
		new ScatterplotLayer<Station, { beforeId?: string }>({
			id: 'stations',
			data: stations,
			getPosition: (station) => station.position,
			getRadius: 6,
			radiusUnits: 'pixels',
			pickable: true,
			beforeId: 'cities'
		})
	];
</script>

<MapLibre mapStyle={style}>
	<GeoJSONSource id="places" data={places}>
		<CircleLayer id="cities" />
	</GeoJSONSource>
	<DeckOverlay {layers} interleaved onClick={(info) => console.log(info.object)} />
</MapLibre>
```

`<DeckOverlay>` adds the `MapLibreOverlay` of `@deck.gl/maplibre` to the map once it has loaded, and removes it when it unmounts. `@deck.gl/core` and `@deck.gl/maplibre` are the peers, from 9.4.2; `@deck.gl/layers`, or any other layer package, is what the app draws with. Install deck.gl's packages at one version: `@deck.gl/layers` 9.4.2 does not compile its shaders on `@deck.gl/core` 9.4.0. `layers` and every other prop of `MapLibreOverlay`, under deck.gl's own names (`onClick`, `onHover`, `getTooltip`, `pickingRadius`…), are handed to the same overlay when they change; one unset goes back to deck.gl's default. `bind:overlay` holds the overlay, for `pickObject` and `pickObjects`. Overlaid, the default, deck.gl draws on a canvas of its own over the map. `interleaved` draws in MapLibre's WebGL2 context, between the style's layers: a deck layer's `beforeId` puts it directly below a layer of the style or one a layer component adds, the others stay above every layer, and both modes draw through a style swap. A `beforeId` not in the style is reported once and the deck layer is drawn on top until that layer is added. deck.gl fixes `interleaved` when the overlay is created, so changing it makes a new one. deck.gl's layer types leave `beforeId` out, hence the second type parameter above. Its [reference page](https://countlinkx-solutions.github.io/maplibrex-svelte/docs/deck-overlay/) has a live demo that switches between the two modes.

### Terra Draw

```sh
npm install terra-draw terra-draw-maplibre-gl-adapter
```

```svelte
<script lang="ts">
	import { MapLibre } from 'maplibrex-svelte';
	import { TerraDraw } from 'maplibrex-svelte/terra-draw';
	import { TerraDrawPolygonMode, TerraDrawSelectMode, type GeoJSONStoreFeatures } from 'terra-draw';

	// Made here, the modes are new for each mount: Terra Draw takes one once.
	const modes = [
		new TerraDrawSelectMode({ flags: { polygon: { feature: { draggable: true } } } }),
		new TerraDrawPolygonMode()
	];

	let mode = $state('polygon');
	let features = $state<GeoJSONStoreFeatures[]>([]);
</script>

<MapLibre mapStyle={style}>
	<TerraDraw {modes} bind:mode bind:features onfinish={(id) => console.log('drawn', id)} />
</MapLibre>
```

`<TerraDraw>` starts [Terra Draw](https://github.com/JamesLMilner/terra-draw) with its MapLibre adapter once the map has loaded, with the modes the app makes, so the app bundles only those. `mode` and `features` bind both ways: `features` holds the drawings, without guidance points or a drawing in progress, after every change, and a value the app writes replaces them by id, with what Terra Draw refuses reported through `onerror`. `onchange`, `onfinish`, `onselect` and `ondeselect` are Terra Draw's events, and `bind:draw` holds the instance for the rest of its API. Drawings survive a style swap, diffed or rebuilt, with the selection, the mode and a drawing in progress: the component puts Terra Draw's sources and layers back and draws everything again, without stopping it. Its layers take their place among the layer components by the markup, or below `renderBelowLayerId`. Terra Draw takes a mode instance once, so make the modes where `<TerraDraw>` is rendered. The peers are `terra-draw` 1.25.0 or later and `terra-draw-maplibre-gl-adapter` 1.2.0 or later. Its [reference page](https://countlinkx-solutions.github.io/maplibrex-svelte/docs/terra-draw/) has a live demo with a style switch.

## Provenance

The component surface is derived from the [official MapLibre GL JS examples](https://maplibre.org/maplibre-gl-js/docs/examples/) rather than invented. Each component exists because real examples need it:

| Component         | Examples it covers                                                                     |
| ----------------- | -------------------------------------------------------------------------------------- |
| `<Terrain>`       | 3D Terrain; quantized-mesh terrain; hybrid satellite with elevation; Sky, Fog, Terrain |
| `<Sky>`           | Sky, Fog, Terrain; globe with an atmosphere                                            |
| `<Projection>`    | the globe family — vector globe, custom layers on a globe, fill extrusion on a globe   |
| `<Light>`         | display buildings in 3D                                                                |
| `<Image>`         | add an icon; generated icon; stretchable image; remote SVG symbol; fallback image      |
| `<CanvasSource>`  | add a canvas source                                                                    |
| `<CustomLayer>`   | custom style layer; three.js and babylon.js models; custom layers on a globe           |
| `<FeatureState>`  | create a hover effect; get features under the mouse pointer                            |
| `<FeatureEvents>` | get features under the mouse pointer; display a popup on click                         |
| `<Protocol>`      | PMTiles source and protocol; addProtocol to transform feature properties               |
| `<GlobalState>`   | filter layer symbols using global state                                                |
| `padding`         | offset the vanishing point using padding                                               |
| `interactions`    | toggle interactions; disable rotation; disable scroll zoom                             |

## Documentation site

`npm run dev` serves a documentation site alongside the library: a page per component with a live demo, generated from a single hand-written registry (`src/docs/registry.ts`), guides listed in `src/docs/guides.ts` with their text in `src/docs/guides/`, plus a playground. A test fails when the props, required props or bindings in the registry differ from a component's `Props` type; the descriptions and the guides are checked by hand, so update them with the component.

| Route               | What it is                                                                      |
| ------------------- | ------------------------------------------------------------------------------- |
| `/`                 | Overview, install, and the design decisions                                     |
| `/docs`             | Every component, grouped by what it does                                        |
| `/docs/<component>` | Live demo, usage, props, gotchas, and the official examples it covers           |
| `/guides`           | The guides, from setup to Content-Security-Policy                               |
| `/guides/<guide>`   | One guide, with runnable samples                                                |
| `/playground`       | One map wired to a source, layers, feature state, overlays and controls at once |
| `/changelog`        | `CHANGELOG.md`, read when the site is built                                     |

The site lives outside `src/lib`, so none of it reaches the published package.

Most demos draw on a world map served with the site, Natural Earth's countries (public domain, `static/demo-data/`, 173 kB). The others read from demotiles.maplibre.org, tile.openstreetmap.org, tiles.mapterhorn.com, pmtiles.io and static-assets.mapbox.com, and a demo whose host fails says so in its frame, naming the host. The component index lists which demos read from which host, under "Demo data".

## Development

```sh
npm install
npm run dev          # demo app in src/routes
npm run check        # svelte-check
npm run test         # unit tests plus real-WebGL component tests
npm run lint
npm run prepack      # build the distributable and validate it with publint
npm run measure:markers  # the Many markers guide's measurement: slow and heavy, run it alone
```

Component tests run in headless Chromium against a real map with an inline, empty style — no mocks and no network.

## License

MIT
