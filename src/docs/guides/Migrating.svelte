<script lang="ts">
	import { resolve } from '$app/paths';
	import Callout from '../ui/Callout.svelte';

	const guide = (slug: string) => resolve('/guides/[slug]', { slug });
</script>

<p>
	All three libraries wrap the same MapLibre in Svelte components, so most of a move is renaming.
	The tables map what the published packages declare, <code>svelte-maplibre</code> 2.1.0 and
	<code>svelte-maplibre-gl</code> 2.2.1, read from their type declarations and sources. What they do not
	list was not checked.
</p>

<h2 id="both">Coming from either</h2>
<ul>
	<li>
		Every source and layer needs an <code>id</code>: here it is required, where both make it
		optional.
	</li>
	<li>
		Map options that MapLibre reads only when it creates the map go in <code>options</code>, read
		once. The camera, <code>padding</code>, the camera limits, from <code>minZoom</code> to
		<code>renderWorldCopies</code>, and the gesture handlers, through <code>interactions</code>, are
		props that follow changes.
	</li>
	<li>
		Add the worker step from the <a href={guide('setup')}>Setup</a> guide: without it a production build
		draws every source empty.
	</li>
	<li>
		Layer events receive MapLibre's own event: the features are in <code>event.features</code> and
		the map in <code>event.target</code>. For a click that also reports empty map, use
		<a href={resolve('/docs/[slug]', { slug: 'feature-events' })}
			><code>&lt;FeatureEvents&gt;</code></a
		>.
	</li>
</ul>

<h2 id="svelte-maplibre">From svelte-maplibre</h2>
<table>
	<thead>
		<tr><th scope="col">svelte-maplibre</th><th scope="col">maplibrex-svelte</th></tr>
	</thead>
	<tbody>
		<tr><td><code>&lt;MapLibre style=&#123;…&#125;&gt;</code></td><td><code>mapStyle</code></td></tr
		>
		<tr>
			<td><code>bind:loaded</code>, <code>onload=&#123;(map) =&gt; …&#125;</code></td>
			<td>
				<code>bind:ready</code>; <code>onload</code> receives MapLibre's event, the map in
				<code>event.target</code>
			</td>
		</tr>
		<tr>
			<td><code>bind:bounds</code></td>
			<td>
				<code>bounds</code>, fitted once; <code>bind:visibleBounds</code> to read them;
				<code>&lt;FitBounds&gt;</code> to fit later
			</td>
		</tr>
		<tr>
			<td><code>standardControls</code></td>
			<td>
				<code>&lt;NavigationControl&gt;</code>, <code>&lt;GeolocateControl&gt;</code>,
				<code>&lt;FullscreenControl&gt;</code> and <code>&lt;ScaleControl&gt;</code>
			</td>
		</tr>
		<tr>
			<td><code>dragPan</code>, <code>dragRotate</code>, <code>zoomOnDoubleClick</code></td>
			<td
				><code>interactions=&#123;&#123; dragPan, dragRotate, doubleClickZoom &#125;&#125;</code
				></td
			>
		</tr>
		<tr>
			<td><code>locale</code>, <code>transformRequest</code>, <code>attributionControl</code></td>
			<td><code>options=&#123;&#123; … &#125;&#125;</code></td>
		</tr>
		<tr>
			<td><code>hash</code></td>
			<td><code>options=&#123;&#123; hash: true &#125;&#125;</code>, MapLibre's own URL hash</td>
		</tr>
		<tr><td><code>projection</code></td><td><code>&lt;Projection type="globe" /&gt;</code></td></tr>
		<tr><td><code>images</code></td><td>One <code>&lt;Image&gt;</code> per image</td></tr>
		<tr>
			<td><code>filterLayers</code></td>
			<td><code>options.transformStyle</code>, filtering <code>next.layers</code></td>
		</tr>
		<tr>
			<td
				><code
					>&lt;GeoJSON cluster=&#123;&#123; radius, maxZoom, minPoints, properties &#125;&#125;&gt;</code
				></td
			>
			<td>
				<code
					>&lt;GeoJSONSource cluster clusterRadius clusterMaxZoom clusterMinPoints
					clusterProperties&gt;</code
				>
			</td>
		</tr>
		<tr>
			<td>
				<code>&lt;VectorTileSource&gt;</code>, <code>&lt;RasterTileSource&gt;</code>,
				<code>&lt;RasterDEMTileSource&gt;</code>
			</td>
			<td>
				<code>&lt;VectorSource&gt;</code>, <code>&lt;RasterSource&gt;</code>,
				<code>&lt;RasterDEMSource&gt;</code>
			</td>
		</tr>
		<tr>
			<td><code>&lt;MapEvents&gt;</code></td>
			<td>Event props on <code>&lt;MapLibre&gt;</code>, or <code>&lt;FeatureEvents&gt;</code></td>
		</tr>
		<tr><td><code>&lt;DefaultMarker&gt;</code></td><td><code>&lt;Marker&gt;</code></td></tr>
		<tr>
			<td><code>&lt;Marker&gt;</code> with markup inside</td>
			<td>
				<code>&lt;Marker&gt;</code> with the markup in <code>&#123;#snippet content()&#125;</code>;
				a
				<code>&lt;Popup&gt;</code> stays a child
			</td>
		</tr>
		<tr><td><code>popupClass</code></td><td><code>className</code></td></tr>
		<tr><td><code>&lt;Control&gt;</code></td><td><code>&lt;CustomControl&gt;</code></td></tr>
		<tr>
			<td><code>beforeLayerType</code></td>
			<td>No equivalent: <code>beforeId</code> names one layer</td>
		</tr>
	</tbody>
</table>
<p>
	<code>hoverCursor</code>, <code>manageHoverState</code> and <code>bind:hovered</code> keep their
	names. There is no equivalent for a <code>&lt;Popup openOn&gt;</code> inside a layer: take the
	click with
	<code>&lt;FeatureEvents&gt;</code> and open a standalone
	<code>&lt;Popup lngLat bind:open&gt;</code>. Nor for <code>&lt;JoinedData&gt;</code>,
	<code>&lt;MarkerLayer&gt;</code>, <code>&lt;ZoomRange&gt;</code>,
	<code>&lt;DeckGlLayer&gt;</code>, <code>&lt;TopoJSON&gt;</code>, <code>&lt;ControlGroup&gt;</code>
	or
	<code>&lt;ControlButton&gt;</code>.
</p>

<h2 id="svelte-maplibre-gl">From svelte-maplibre-gl</h2>
<table>
	<thead>
		<tr><th scope="col">svelte-maplibre-gl</th><th scope="col">maplibrex-svelte</th></tr>
	</thead>
	<tbody>
		<tr><td><code>&lt;MapLibre style=&#123;…&#125;&gt;</code></td><td><code>mapStyle</code></td></tr
		>
		<tr><td><code>inlineStyle</code></td><td><code>style</code></td></tr>
		<tr>
			<td>Any other map option as a prop</td>
			<td>
				The props named above, or <code>options=&#123;&#123; … &#125;&#125;</code>, read once
			</td>
		</tr>
		<tr>
			<td><code>&#123;#snippet children(map)&#125;</code></td>
			<td><code>&#123;#snippet children(&#123; map &#125;)&#125;</code></td>
		</tr>
		<tr><td><code>globalState</code></td><td><code>&lt;GlobalState …values /&gt;</code></td></tr>
		<tr>
			<td><code>&lt;RawSource type="geojson" …&gt;</code></td>
			<td><code>&lt;Source spec=&#123;&#123; type: 'geojson', … &#125;&#125;&gt;</code></td>
		</tr>
		<tr><td><code>&lt;RawLayer&gt;</code></td><td><code>&lt;Layer&gt;</code></td></tr>
		<tr>
			<td>
				<code>&lt;VectorTileSource&gt;</code>, <code>&lt;RasterTileSource&gt;</code>,
				<code>&lt;RasterDEMTileSource&gt;</code>
			</td>
			<td>
				<code>&lt;VectorSource&gt;</code>, <code>&lt;RasterSource&gt;</code>,
				<code>&lt;RasterDEMSource&gt;</code>
			</td>
		</tr>
		<tr>
			<td><code>&lt;Marker lnglat&gt;</code>, <code>bind:lnglat</code></td>
			<td><code>lngLat</code>, <code>bind:lngLat</code></td>
		</tr>
		<tr>
			<td><code>&lt;Popup lnglat class&gt;</code></td>
			<td><code>lngLat</code>, <code>className</code></td>
		</tr>
		<tr
			><td><code>&lt;FullScreenControl&gt;</code></td><td><code>&lt;FullscreenControl&gt;</code></td
			></tr
		>
		<tr>
			<td><code>&lt;Hash /&gt;</code></td>
			<td><code>options=&#123;&#123; hash: true &#125;&#125;</code></td>
		</tr>
		<tr>
			<td><code>&lt;Protocol scheme loadFn&gt;</code></td>
			<td><code>&lt;Protocol name handler&gt;</code></td>
		</tr>
		<tr>
			<td><code>&lt;Image id image options=&#123;…&#125;&gt;</code></td>
			<td><code>&lt;Image id image&gt;</code> with each option as a prop, or <code>url</code></td>
		</tr>
		<tr>
			<td><code>&lt;QueryRenderedFeatures&gt;</code></td>
			<td>
				<code>&lt;FeatureEvents&gt;</code> under the pointer;
				<a href={guide('selecting-features')}>Selecting features</a> for a box
			</td>
		</tr>
		<tr>
			<td><code>import 'svelte-maplibre-gl/vite'</code></td>
			<td><code>maplibreWorker()</code> and <code>setWorkerUrl(workerUrl)</code></td>
		</tr>
	</tbody>
</table>
<p>
	<code>&lt;FeatureState&gt;</code>, <code>&lt;CustomControl&gt;</code>, <code>content</code> on
	<code>&lt;Marker&gt;</code>, <code>bind:open</code> on <code>&lt;Popup&gt;</code> and
	<code>bind:source</code> keep their names. There is no equivalent for <code>bind:roll</code>,
	<code>bind:elevation</code> or <code>bind:padding</code>, <code>trackPointer</code> on
	<code>&lt;Popup&gt;</code>, <code>group</code> on <code>&lt;CustomControl&gt;</code>, or
	<code>&lt;Sprite&gt;</code>, <code>&lt;ImageLoader&gt;</code> and
	<code>&lt;QuerySourceFeatures&gt;</code>.
</p>

<Callout title="Not checked">
	<p>
		Behaviour beyond the names: how each library reacts to a changed prop, a style swap or a source
		that mounts late. This library's own is in its component pages and the other guides.
	</p>
</Callout>

<h2 id="deprecated">Deprecated in this library</h2>
<p>
	0.5.0 deprecates <code>setMapContext</code>, <code>setSourceContext</code> and
	<code>setMarkerContext</code>, and the <code>epoch</code> of <code>SourceContext</code>. They work
	as before, editors show them struck through, and they will be removed before 1.0.
</p>
<ul>
	<li>
		<code>setMapContext</code>: a map context built by hand is not enough for sources, layers and
		the other style components, which need <code>&lt;MapLibre&gt;</code>. Render them inside it, and
		read its context with <code>getMapContext()</code>.
	</li>
	<li>
		<code>setSourceContext</code>: give a layer outside a source component its source with the
		<code>source</code> prop.
	</li>
	<li>
		<code>setMarkerContext</code>: a <code>&lt;Popup&gt;</code> outside a
		<code>&lt;Marker&gt;</code> takes <code>lngLat</code>.
	</li>
	<li>
		<code>epoch</code>: the library no longer reads it. To act on a recreated source, read the
		instance from <code>bind:source</code>, which changes with each recreate.
	</li>
</ul>
