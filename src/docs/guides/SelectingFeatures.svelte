<script lang="ts">
	import { resolve } from '$app/paths';
	import CodeBlock from '../ui/CodeBlock.svelte';
	import BoxSelectDemo from '../demos/BoxSelectDemo.svelte';
	import { boxExample } from '../samples/selecting-features.js';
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
