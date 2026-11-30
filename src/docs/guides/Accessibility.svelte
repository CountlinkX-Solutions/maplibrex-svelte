<script lang="ts">
	import CodeBlock from '../ui/CodeBlock.svelte';
	import AccessibilityDemo from '../demos/AccessibilityDemo.svelte';

	const namingExample = `<h2 id="stores-heading">Stores near you</h2>
<p id="map-keys">Arrow keys move the map, + and - zoom, Shift with the arrows turns and tilts it.</p>

<div style="height: 400px">
  <MapLibre
    mapStyle="https://example.com/style.json"
    aria-labelledby="stores-heading"
    aria-describedby="map-keys"
  />
</div>`;

	const localeExample = `<MapLibre
  {mapStyle}
  options={{
    locale: {
      'Map.Title': 'Karte',
      'Marker.Title': 'Kartenmarkierung',
      'Popup.Close': 'Popup schließen'
    }
  }}
/>`;

	const markerExample = `{#each stores as store (store.id)}
  <Marker
    lngLat={store.at}
    aria-label={store.name}
    role="button"
    tabindex={0}
    onclick={() => (selected = store)}
  >
    {#snippet content()}
      <span class="chip">{store.name}</span>
    {/snippet}
  </Marker>
{/each}`;
</script>

<p>
	MapLibre already makes the map, its controls and its default markers usable from the keyboard, and
	names them in English unless you pass a translation. The library adds the props to name the map
	and to make your own markers reachable and usable from the keyboard. This page says what each part
	does on maplibre-gl 6.10 and 6.19, which behave the same here; the specs behind it pass on 6.20.
</p>

<h2 id="naming-the-map">Naming the map</h2>
<p>
	MapLibre makes its canvas the element of the map that takes keyboard focus: it gives it
	<code>tabindex="0"</code>, or <code>-1</code> with <code>interactive: false</code> in
	<code>options</code>, the role <code>region</code>, and the name "Map". The container that
	<code>&lt;MapLibre&gt;</code> renders has no role and no name.
</p>
<p>
	<code>aria-label</code> on <code>&lt;MapLibre&gt;</code> replaces that name.
	<code>aria-labelledby</code> names the map after another element, such as a heading the page
	already shows, and <code>aria-describedby</code> points at a description, such as a note on the
	keys. <code>role</code> replaces <code>region</code>. All four go to the canvas, not to the
	container. The container has no role, so a name on it would name nothing; with a role as well it
	would be a second region around MapLibre's; and focus lands on the canvas either way. They follow
	changes, and unsetting one gives back what MapLibre put there. The library adds no name of its
	own.
</p>

<CodeBlock code={namingExample} />

<p>
	To translate the names MapLibre gives the map, its markers and its controls, pass
	<code>options.locale</code>. It is read once, when the map is created, and covers every string
	MapLibre shows, such as the zoom buttons and the popup close button.
</p>

<CodeBlock code={localeExample} />

<h2 id="keyboard">Moving the map with the keyboard</h2>
<p>While the canvas has focus, MapLibre's keyboard handler moves the camera:</p>
<ul>
	<li>the arrow keys pan the map by 100 pixels;</li>
	<li>
		<kbd>+</kbd> or <kbd>=</kbd> zooms in one level and <kbd>-</kbd> zooms out, two levels with
		<kbd>Shift</kbd>;
	</li>
	<li>
		<kbd>Shift</kbd> with the left and right arrows turns the map by 15 degrees, and with the up and down
		arrows tilts it by 10;
	</li>
	<li>keys pressed with <kbd>Alt</kbd>, <kbd>Ctrl</kbd> or <kbd>Meta</kbd> are left alone.</li>
</ul>
<p>
	Each move eases over 300 milliseconds. <code>interactions={'{{ keyboard: false }}'}</code> turns
	the handler off, and back on. MapLibre gives no description of these keys; pass one with
	<code>aria-describedby</code> if your users need it.
</p>

<h2 id="markers">Markers</h2>
<p>
	MapLibre names its default pin "Map marker", gives it the role <code>img</code>, or
	<code>button</code> while it is draggable or has a popup, and makes it focusable only then. A
	focused draggable pin moves by one pixel per arrow key, ten with <kbd>Shift</kbd>. Markup in a
	<code>content</code> snippet gets no role, no name and no tab stop: MapLibre leaves it to the app,
	unless a <code>&lt;Popup&gt;</code> is nested in the marker, which makes it focusable and lets
	<kbd>Enter</kbd> and <kbd>Space</kbd> open and close the popup.
</p>
<p>
	<code>aria-label</code>, <code>role</code> and <code>tabindex</code> on
	<code>&lt;Marker&gt;</code> go to the marker element, the default pin or your content. On a
	default pin they replace MapLibre's own, which come back when you unset them.
	<code>tabindex</code>
	makes the marker focusable, and while it is set <kbd>Enter</kbd> and <kbd>Space</kbd> pressed on
	the marker do what a click on it does: they call <code>onclick</code> and open or close a nested
	<code>&lt;Popup&gt;</code>, once. They are not a click on the map, so the map's
	<code>onclick</code> and <code>&lt;FeatureEvents&gt;</code> do not see them. A key pressed on
	something focusable inside your content is left to it. A marker you give no
	<code>tabindex</code> stays out of the tab order, as MapLibre leaves it.
</p>

<CodeBlock code={markerExample} />

<p>
	A <code>&lt;button&gt;</code> inside the content is focusable on its own, and its click reaches
	the marker's <code>onclick</code>. With a nested <code>&lt;Popup&gt;</code>, though, MapLibre
	opens the popup on the key and closes it again on the click that follows, so make the marker
	itself focusable with <code>tabindex</code> instead.
</p>

<AccessibilityDemo />

<h2 id="popups">Popups</h2>
<p>
	When a popup opens, MapLibre moves focus to the first thing in it that takes focus: a link, a
	button, a field, or the close button, which comes last. <code>focusAfterOpen={'{false}'}</code>
	leaves focus where it is. The close button is labelled "Close popup", <code>'Popup.Close'</code>
	in
	<code>options.locale</code>.
</p>
<p>
	MapLibre gives a popup no role, does not close it on <kbd>Escape</kbd>, and does not move focus
	anywhere when it closes: focus goes back to the page. To send it back to the marker, focus the
	marker's element, <code>marker.getElement()</code> from <code>bind:marker</code>, in the popup's
	<code>onclose</code>.
</p>

<h2 id="reduced-motion">Reduced motion</h2>
<p>
	When the system asks for reduced motion (<code>prefers-reduced-motion: reduce</code>), MapLibre
	makes <code>easeTo</code>, <code>flyTo</code> and <code>fitBounds</code> jump to the end at once,
	keyboard moves included, unless the call passes <code>essential: true</code>, and leaves out the
	glide after a pan gesture. <code>reduceMotion</code> in <code>options</code> overrides what the system
	says, for every map on the page: MapLibre keeps the setting once for all of them.
</p>
<p>
	The library animates nothing of its own. Camera props move the map with MapLibre's
	<code>jumpTo</code>, <code>easeTo</code> or <code>flyTo</code>, as <code>cameraMode</code> says,
	and
	<code>&lt;FitBounds&gt;</code> with <code>fitBounds</code>, none of them essential, so they follow
	the setting. <code>&lt;FitBounds essential&gt;</code> animates anyway, as MapLibre's option says. The
	library's only CSS sizes the map container.
</p>
