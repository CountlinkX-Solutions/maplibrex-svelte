<script lang="ts">
	import { resolve } from '$app/paths';
	import CodeBlock from '../ui/CodeBlock.svelte';
	import BoxSelectDemo from '../demos/BoxSelectDemo.svelte';

	// Split so the literals never contain a real closing script tag or a style
	// tag, which the Svelte parser and its preprocessors would act on.
	const CLOSE_SCRIPT = '<' + '/script>';
	const OPEN_STYLE = '<' + 'style>';
	const CLOSE_STYLE = '<' + '/style>';

	const boxExample = `<script lang="ts">
  import {
    CircleLayer,
    FeatureEvents,
    FeatureState,
    GeoJSONSource,
    MapLibre,
    type MapMouseEvent
  } from 'maplibrex-svelte';
  import type { FeatureCollection, Point } from 'geojson';

  // Points with a unique name, which promoteId makes their id.
  let { places }: { places: FeatureCollection<Point, { name: string }> } = $props();

  type Corner = MapMouseEvent['point'];

  let box = $state<{ start: Corner; end: Corner } | null>(null);
  let selected = $state<Array<string | number>>([]);
  // The <FeatureEvents> nested in the layer below, for its query.
  let dots = $state<FeatureEvents>();

  function press(event: MapMouseEvent) {
    if (!event.originalEvent.shiftKey) return;
    // Keeps this drag from MapLibre: no pan, and no zoom to a box of its own.
    event.preventDefault();
    box = { start: event.point, end: event.point };
  }

  function drag(event: MapMouseEvent) {
    if (box) box = { ...box, end: event.point };
  }

  function release(event: MapMouseEvent) {
    if (!box) return;
    const features = dots?.query([box.start, event.point]) ?? [];
    // A feature drawn across two tiles is found once in each.
    selected = [...new Set(features.flatMap((feature) => feature.id ?? []))];
    box = null;
  }
${CLOSE_SCRIPT}

<!-- Ends a drag released off the map, where the map sees no mouseup. -->
<svelte:window onmouseup={() => (box = null)} />

<div class="stage">
  <MapLibre
    mapStyle="https://example.com/style.json"
    onmousedown={press}
    onmousemove={drag}
    onmouseup={release}
  >
    <GeoJSONSource id="places" data={places} promoteId="name">
      {#each selected as id (id)}
        <FeatureState {id} state={{ selected: true }} />
      {/each}
      <CircleLayer
        id="places-dots"
        paint={{
          'circle-radius': 6,
          'circle-color': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            '#f59e0b',
            '#0d9488'
          ]
        }}
      >
        <FeatureEvents bind:this={dots} />
      </CircleLayer>
    </GeoJSONSource>
  </MapLibre>

  {#if box}
    <div
      class="box"
      style:left="{Math.min(box.start.x, box.end.x)}px"
      style:top="{Math.min(box.start.y, box.end.y)}px"
      style:width="{Math.abs(box.end.x - box.start.x)}px"
      style:height="{Math.abs(box.end.y - box.start.y)}px"
    ></div>
  {/if}
</div>

${OPEN_STYLE}
  .stage {
    position: relative;
    height: 400px;
  }

  .box {
    position: absolute;
    border: 1px solid #0d9488;
    background: rgb(13 148 136 / 18%);
    pointer-events: none;
  }
${CLOSE_STYLE}`;
</script>

<p>
	A selection is feature state. Mount a
	<a href={resolve('/docs/[slug]', { slug: 'feature-state' })}><code>&lt;FeatureState&gt;</code></a>
	for each selected feature and read the state in a paint expression: the library sets it, sets it again
	after a style swap or a source recreate, and removes it when the component unmounts. What decides the
	selection is up to you, a click or a box the user drags.
</p>

<h2 id="click">Select with a click</h2>
<p>
	<a href={resolve('/docs/[slug]', { slug: 'feature-events' })}
		><code>&lt;FeatureEvents&gt;</code></a
	>
	hands a click the features under it, and an empty list on empty map, so one handler selects a feature
	and clears the selection. Its page shows the handler, and the hover demo there runs it. No raw map is
	involved.
</p>

<h2 id="box">Select with a box</h2>
<p>
	MapLibre zooms to a box dragged with Shift held. To select with that drag instead, take it from
	the map's mouse events. <code>onmousedown</code>, <code>onmousemove</code> and
	<code>onmouseup</code> on <code>&lt;MapLibre&gt;</code> receive MapLibre's
	<code>MapMouseEvent</code>, with the pixel position from the top left corner of the map in
	<code>point</code> and the DOM event in <code>originalEvent</code>. Calling
	<code>preventDefault()</code> on the press keeps the drag from MapLibre, so it neither pans nor zooms.
	Draw the box as an element over the map, and on release ask for the features drawn inside it:
</p>

<CodeBlock code={boxExample} />

<p>
	The release asks the <code>&lt;FeatureEvents&gt;</code> nested in the layer for the features drawn
	inside the box: <code>query</code>, called on the instance from <code>bind:this</code>, takes the
	box as two screen points in either order and returns the features of the layer it is nested in, or
	of the <code>layers</code> it names, and an empty list when nothing is hit. It needs no handler,
	and the recipe makes no call to MapLibre and needs no <code>bind:map</code>.
</p>
<ul>
	<li>
		Only a drag with Shift held selects. A plain drag pans as before, and so does a finger, which
		fires touch events rather than mouse events.
	</li>
	<li>
		The box element and the map share their top left corner: both sit in one positioned element, the
		box after the map, which fills it.
	</li>
	<li>
		<code>query</code> finds what the map draws: not the features of a hidden layer or of a layer outside
		its zoom range, nor a label hidden by collision.
	</li>
	<li>Feature state needs ids. <code>promoteId</code> takes them from a property.</li>
	<li>
		A box needs a mouse or a pen. Give keyboard and touch users another way to select, such as a
		list of the features.
	</li>
</ul>

<BoxSelectDemo />
