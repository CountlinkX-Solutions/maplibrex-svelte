<script lang="ts">
	import { resolve } from '$app/paths';
	import Callout from '../ui/Callout.svelte';

	const guide = (slug: string) => resolve('/guides/[slug]', { slug });
</script>

<p>
	All three libraries wrap the same MapLibre in Svelte components, so most of a move is renaming.
	The tables map what the published packages declare, read from their type declarations and sources:
	<code>svelte-maplibre</code> 2.1.0, and <code>svelte-maplibre-gl</code> 2.2.1 with its packages
	<code>@svelte-maplibre-gl/pmtiles</code> 2.0.1, <code>@svelte-maplibre-gl/contour</code> 2.0.1,
	<code>@svelte-maplibre-gl/deckgl</code> 2.0.2 and <code>@svelte-maplibre-gl/terradraw</code> 2.1.0,
	the latest releases on 30 November 2026. What they do not list was not checked, and what is said of
	them holds for those versions.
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
		MapLibre 6 needs its worker's URL. svelte-maplibre's README sets it with a
		<code>?worker&amp;url</code> import, and svelte-maplibre-gl with
		<code>import 'svelte-maplibre-gl/vite'</code>. This library sets none for you: keep your step,
		or use the Vite plugin from the <a href={guide('setup')}>Setup</a> guide. Without one a production
		build draws every source empty.
	</li>
	<li>
		Layer events receive MapLibre's own event: the features are in <code>event.features</code> and
		the map in <code>event.target</code>. For a click that also reports empty map, use
		<a href={resolve('/docs/[slug]', { slug: 'feature-events' })}
			><code>&lt;FeatureEvents&gt;</code></a
		>.
	</li>
	<li>
		A layer is drawn where it is written, also when it mounts later, behind an <code
			>&#123;#if&#125;</code
		>. In both, a layer that mounts after the others goes on top of them unless it has a
		<code>beforeId</code>, or in svelte-maplibre a <code>beforeLayerType</code>: one that counted on
		that needs moving to the end of the markup.
	</li>
	<li>
		As in both, a GeoJSON source sends <code>data</code> to the map again only when it is a new
		object: a change made in place, to <code>$state</code> too, does not reach the map. The
		<a href={guide('geojson-data')}>GeoJSON data</a> guide has the ways to send one.
	</li>
	<li>
		The <a href={guide('integrations')}>integrations</a> come from entries of their own, each with the
		library it wraps installed by the app: the rows for them are below.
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
		<tr>
			<td>
				Layer <code>onclick=&#123;(info) =&gt; …&#125;</code>: <code>info.features</code>,
				<code>info.map</code>, <code>info.clusterId</code>
			</td>
			<td>
				<code>onclick=&#123;(event) =&gt; …&#125;</code>: <code>event.features</code>,
				<code>event.target</code>, <code>event.features[0].properties.cluster_id</code>
			</td>
		</tr>
		<tr>
			<td><code>applyToClusters</code></td>
			<td>
				<code>filter=&#123;['has', 'point_count']&#125;</code>, or
				<code>['!', ['has', 'point_count']]</code> for the points alone
			</td>
		</tr>
		<tr>
			<td><code>hoverStateFilter(normal, hovered)</code></td>
			<td>
				The expression it returns:
				<code>['case', ['boolean', ['feature-state', 'hover'], false], hovered, normal]</code>
			</td>
		</tr>
		<tr>
			<td><code>&lt;ZoomRange minzoom maxzoom&gt;</code></td>
			<td><code>minzoom</code> and <code>maxzoom</code> on each layer</td>
		</tr>
		<tr>
			<td><code>&lt;MarkerLayer&gt;</code> and its <code>children(&#123; feature &#125;)</code></td>
			<td>
				<a href={resolve('/docs/[slug]', { slug: 'feature-markers' })}
					><code>&lt;FeatureMarkers&gt;</code></a
				>
				in the source, with a <code>marker</code> snippet for points and a <code>cluster</code> one for
				clusters
			</td>
		</tr>
		<tr>
			<td><code>diffStyleUpdates</code></td>
			<td>
				Nothing to set: the style is diffed whenever the map has a loaded one (<a
					href={guide('switching-styles')}>Switching styles</a
				>)
			</td>
		</tr>
		<tr>
			<td>
				A <code>pmtiles://</code> URL on <code>&lt;VectorTileSource&gt;</code> or
				<code>&lt;RasterTileSource&gt;</code>, which registers the protocol
			</td>
			<td>
				The same URL, and <code>&lt;PMTilesProtocol /&gt;</code> from
				<code>maplibrex-svelte/pmtiles</code>, with <code>pmtiles</code> 4 installed
			</td>
		</tr>
		<tr>
			<td
				><code>&lt;DeckGlLayer type=&#123;ScatterplotLayer&#125; data …&gt;</code>, one per layer</td
			>
			<td>
				One <code
					>&lt;DeckOverlay layers=&#123;[new ScatterplotLayer(&#123; data, … &#125;)]&#125;&gt;</code
				>
				from <code>maplibrex-svelte/deckgl</code>, on <code>@deck.gl/maplibre</code> rather than
				<code>@deck.gl/mapbox</code>; deck.gl's own <code>onClick</code> and <code>onHover</code>
			</td>
		</tr>
	</tbody>
</table>
<p>
	<code>hoverCursor</code>, <code>manageHoverState</code> and <code>bind:hovered</code> keep their
	names. There is no equivalent for a <code>&lt;Popup openOn&gt;</code> inside a layer: take the
	click with
	<code>&lt;FeatureEvents&gt;</code> and open a standalone
	<code>&lt;Popup lngLat bind:open&gt;</code>. Nor for <code>&lt;JoinedData&gt;</code>,
	<code>&lt;TopoJSON&gt;</code>, <code>&lt;ControlGroup&gt;</code> or
	<code>&lt;ControlButton&gt;</code>.
</p>

<h3 id="svelte-maplibre-behaviour">What behaves differently</h3>
<ul>
	<li>
		<code>bind:center</code> holds <code>[lng, lat]</code> and is written on every frame of a move,
		as are the other camera bindings. svelte-maplibre writes them once the move ends, the centre as
		a
		<code>LngLat</code>.
	</li>
	<li>
		A new <code>mapStyle</code> is diffed into the one shown when there is one, where
		svelte-maplibre replaces the style unless <code>diffStyleUpdates</code> is set. Both put back the
		sources and layers you added.
	</li>
	<li>
		The camera limits and the gesture handlers follow changes, and so do the <code>tiles</code> and
		<code>url</code> of a tile source. svelte-maplibre applies most map and source props only when it
		creates the map or the source.
	</li>
</ul>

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
		<tr>
			<td>
				<code>&lt;PMTilesProtocol pmtiles&gt;</code> from <code>@svelte-maplibre-gl/pmtiles</code>
			</td>
			<td>
				<code>&lt;PMTilesProtocol archives&gt;</code> from <code>maplibrex-svelte/pmtiles</code>;
				the scheme is always <code>pmtiles</code>
			</td>
		</tr>
		<tr>
			<td>
				<code>&lt;MapLibreContourSource url encoding maxzoom tileOptions&gt;</code> with the layers
				inside, from <code>@svelte-maplibre-gl/contour</code>
			</td>
			<td>
				<code>&lt;ContourProtocol url encoding maxzoom thresholds …&gt;</code> from
				<code>maplibrex-svelte/contour</code>, each contour option a prop, and your vector source in
				its
				<code>children(&#123; demUrl, contourUrl &#125;)</code>
			</td>
		</tr>
		<tr>
			<td><code>&lt;DeckGLOverlay&gt;</code> from <code>@svelte-maplibre-gl/deckgl</code></td>
			<td>
				<code>&lt;DeckOverlay&gt;</code> from <code>maplibrex-svelte/deckgl</code>, which takes
				deck.gl's overlay props under their own names as it does, on <code>@deck.gl/maplibre</code>
				rather than <code>@deck.gl/mapbox</code>. A changed <code>interleaved</code> makes a new overlay,
				where it is read once there.
			</td>
		</tr>
		<tr>
			<td>
				<code>&lt;TerraDraw mode modes&gt;</code> from <code>@svelte-maplibre-gl/terradraw</code>
			</td>
			<td>
				<code>&lt;TerraDraw modes bind:mode bind:features&gt;</code> from
				<code>maplibrex-svelte/terra-draw</code>; <code>idStrategy</code>, <code>tracked</code> and
				<code>undoRedo</code> go in <code>options</code>, as the <code>TerraDraw</code> constructor takes
				them
			</td>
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
	<code>&lt;QuerySourceFeatures&gt;</code>, nor for <code>scheme</code>, <code>metadata</code> and
	<code>errorOnMissingTile</code> on <code>&lt;PMTilesProtocol&gt;</code>,
	<code>bind:demSource</code>
	and <code>getTile</code> on <code>&lt;MapLibreContourSource&gt;</code>, or <code>onready</code>
	and
	<code>onhistory</code> on <code>&lt;TerraDraw&gt;</code>; for the history, listen on the instance
	from <code>bind:draw</code>.
</p>
<p>
	Layer events take MapLibre's own event here as there, and a layer whose <code>beforeId</code> changes
	moves in both.
</p>

<Callout title="Not checked">
	<p>
		Behaviour beyond what is said above, such as how the other libraries handle a source that mounts
		late or a style that fails to load. This library's own is in its component pages and the other
		guides.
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
