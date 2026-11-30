<script lang="ts">
	import { resolve } from '$app/paths';
	import CodeBlock from '../ui/CodeBlock.svelte';
	import ClusterDemo from '../demos/ClusterDemo.svelte';
	import LiveDataDemo from '../demos/LiveDataDemo.svelte';

	// Split so the literal never contains a real closing script tag, which the
	// Svelte parser would treat as the end of this block.
	const CLOSE_SCRIPT = '<' + '/script>';

	const replaceExample = `<script lang="ts">
  import { MapLibre, GeoJSONSource, CircleLayer } from 'maplibrex-svelte';
  import type { Feature, FeatureCollection, Point } from 'geojson';

  let stops = $state.raw<FeatureCollection<Point>>({ type: 'FeatureCollection', features: [] });

  function add(stop: Feature<Point>) {
    stops = { ...stops, features: [...stops.features, stop] };
  }
${CLOSE_SCRIPT}

<MapLibre mapStyle="https://example.com/style.json">
  <GeoJSONSource id="stops" data={stops}>
    <CircleLayer id="stops-dots" paint={{ 'circle-radius': 5 }} />
  </GeoJSONSource>
</MapLibre>`;

	const diffExample = `<script lang="ts">
  import type { GeoJSONSource as MapLibreGeoJSONSource } from 'maplibre-gl';
  import { MapLibre, GeoJSONSource, CircleLayer } from 'maplibrex-svelte';
  import type { Feature, FeatureCollection, Point } from 'geojson';

  // Every feature has an id, which updateData finds features by.
  let vehicles = $state.raw<FeatureCollection<Point>>(initialVehicles);
  let source = $state<MapLibreGeoJSONSource | null>(null);

  async function moved(id: number, coordinates: [number, number]) {
    const newGeometry: Point = { type: 'Point', coordinates };

    // Sent to the map as a diff, instead of the whole collection.
    await source?.updateData({ update: [{ id, newGeometry }] });

    // Then applied to the data in place, which the library does not see,
    // so it is still there when the library sends the data again.
    const vehicle = vehicles.features.find((feature) => feature.id === id);
    if (vehicle) vehicle.geometry = newGeometry;
  }
${CLOSE_SCRIPT}

<MapLibre mapStyle="https://example.com/style.json">
  <GeoJSONSource id="vehicles" data={vehicles} bind:source>
    <CircleLayer id="vehicles-dots" paint={{ 'circle-radius': 4 }} />
  </GeoJSONSource>
</MapLibre>`;

	const clusterExample = `<script lang="ts">
  import type { GeoJSONSource as MapLibreGeoJSONSource } from 'maplibre-gl';
  import type { Point } from 'geojson';
  import {
    MapLibre,
    GeoJSONSource,
    CircleLayer,
    FeatureEvents,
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
${CLOSE_SCRIPT}

<MapLibre mapStyle="https://example.com/style.json" bind:center bind:zoom>
  <GeoJSONSource id="places" data={places} cluster bind:source>
    <CircleLayer id="clusters" filter={['has', 'point_count']} hoverCursor="pointer" />
    <CircleLayer id="places-dots" filter={['!', ['has', 'point_count']]} />
  </GeoJSONSource>

  <FeatureEvents layers={['clusters']} onclick={expand} />
</MapLibre>`;
</script>

<p>
	<code>&lt;GeoJSONSource&gt;</code> compares <code>data</code> by reference and never walks it. A
	new value is sent to the map with <code>setData</code>, even when it is equal to the old one, and
	a change made inside the value you passed is not sent at all. That keeps a large collection free
	to compare, and it leaves you two ways to update the map: replace the data, or send MapLibre a
	diff.
</p>

<h2 id="replace">Replace the data</h2>
<p>
	Assign a new collection. <code>$state.raw</code> suits data you replace, because it skips the deep
	proxy that <code>$state</code> builds over every feature and coordinate:
</p>

<CodeBlock code={replaceExample} />

<p>
	A change made in place, such as <code>data.features.push(feature)</code>, keeps the reference, so
	it never reaches the map, on <code>$state</code> data too. Following such changes would mean reading
	every feature on every change and sending the whole collection each time, which is what replacing it
	already does.
</p>

<h2 id="update-data">Send a diff</h2>
<p>
	For a large collection that changes a few features at a time, MapLibre's
	<code>updateData</code> sends only the change. Call it on the source instance from
	<code>bind:source</code>, which is <code>null</code> until the source is in the style and whenever
	it is out of it, so check it first. The diff adds, removes and updates features by id: every
	feature needs a unique <code>id</code>, or <code>promoteId</code> naming a property that holds
	one. Without them MapLibre reports
	<code>GeoJSON data is not compatible with updateData</code> through <code>onerror</code>. A
	clustered source takes a diff too, and groups its points again.
</p>

<CodeBlock code={diffExample} />

<p>
	The library does not see a diff: it changes what the map shows, not <code>data</code>. Whenever
	the library sends <code>data</code> again, the map shows <code>data</code> as it is at that
	moment, and a diff that <code>data</code> does not hold is gone. That happens when:
</p>
<ul>
	<li>you pass a new <code>data</code>, which is sent whole with <code>setData</code>;</li>
	<li>
		the source is recreated, when an option without a setter changes, or <code>data</code> and the cluster
		options change at once;
	</li>
	<li>
		the style is swapped, after which the source is added to the new style, with a new instance in
		<code>bind:source</code>.
	</li>
</ul>
<p>
	So apply each change to <code>data</code> in place as well, as above. The library compares by
	reference, so it sends nothing then, and what it sends later already holds the change. Make the
	change once <code>updateData</code> has resolved, not before: MapLibre keeps the data you passed
	and reads it to tell which tiles the diff touches, so a feature already moved or removed there is
	not drawn again where it was, and stays on the map at its old place too. While
	<code>bind:source</code> is <code>null</code> there is nothing to wait for: change the data in
	place, and it reaches the map when the source is added again. With a URL as <code>data</code>
	there is nothing to change in place, so a diff lasts until the library sends the URL again.
</p>

<LiveDataDemo />

<h2 id="clusters">Expand a cluster</h2>
<p>
	A clustered source draws a cluster feature where points are close together, with its
	<code>cluster_id</code>
	and <code>point_count</code> in its properties. The source answers
	<code>getClusterExpansionZoom</code>, the zoom at which a cluster splits, and
	<code>getClusterLeaves</code>, the points in it. Take the click with
	<a href={resolve('/docs/[slug]', { slug: 'feature-events' })}
		><code>&lt;FeatureEvents&gt;</code></a
	>
	on the cluster layer, ask the source from <code>bind:source</code>, and move the camera through
	the bound camera props. Both are assigned in one update, so the map moves to them in one
	animation.
</p>

<CodeBlock code={clusterExample} />

<ClusterDemo />
