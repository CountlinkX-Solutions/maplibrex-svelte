/**
 * The single source of truth for the documentation site.
 *
 * Component pages are generated from this data, but the data itself is written
 * by hand, so update an entry whenever its component changes.
 * `registry-props.test.ts` checks the prop names, required props and bindings
 * against each component's `Props` type; descriptions, types and defaults are
 * checked by nobody. Lives outside `src/lib` so none of it reaches the
 * published package.
 */

export type PropDoc = {
	/**
	 * The prop, or several separated by commas. A placeholder in angle
	 * brackets stands for every prop the component takes from a type that no
	 * other row names: `on<event>`, `<property>-transition`, `<option>`, or
	 * `<any>` for any name.
	 */
	name: string;
	type: string;
	default?: string;
	required?: boolean;
	description: string;
};

/** A function a component exports, called on the instance from `bind:this`. */
export type MethodDoc = {
	name: string;
	/** The call, as `name(parameter: Type): Result`. */
	signature: string;
	description: string;
};

export type CategoryId =
	'map' | 'controls' | 'sources' | 'layers' | 'overlays' | 'style' | 'data' | 'integrations';

/**
 * The optional entry a component of an integration comes from, and the
 * command that installs the library it needs, which the app adds itself.
 */
export type EntryDoc = {
	path: `maplibrex-svelte/${string}`;
	install: string;
};

export type ComponentDoc = {
	slug: string;
	name: string;
	category: CategoryId;
	/** Set for a component of an optional entry; unset, it comes from `maplibrex-svelte`. */
	entry?: EntryDoc;
	/** One sentence, leading with what the component does. */
	summary: string;
	/** The smallest snippet that actually works. */
	usage: string;
	props: PropDoc[];
	/** Two-way bindings, listed separately because they are the non-obvious part. */
	bindings?: string[];
	/** The functions it exports, reached through `bind:this`. */
	methods?: MethodDoc[];
	/** Gotchas a reader would otherwise discover the hard way. */
	notes?: string[];
	/** Official MapLibre examples this component covers. */
	examples?: string[];
	/** Slugs of the guides that say more about it, linked from its page. */
	guides?: string[];
	/** Key into the live demo registry. */
	demo?: string;
};

export const CATEGORIES: Array<{ id: CategoryId; title: string; blurb: string }> = [
	{
		id: 'map',
		title: 'Map',
		blurb: 'The root component every other one lives inside, and fitting its camera to data.'
	},
	{ id: 'controls', title: 'Controls', blurb: 'Buttons and widgets docked to a map corner.' },
	{ id: 'sources', title: 'Sources', blurb: 'Where the data comes from.' },
	{ id: 'layers', title: 'Layers', blurb: 'How that data is drawn.' },
	{ id: 'overlays', title: 'Overlays', blurb: 'DOM anchored to a coordinate.' },
	{
		id: 'style',
		title: 'Style state',
		blurb: 'Properties of the style rather than entries in it.'
	},
	{
		id: 'data',
		title: 'Data',
		blurb: 'Features under the pointer, feature state and custom URL schemes.'
	},
	{
		id: 'integrations',
		title: 'Integrations',
		blurb:
			'Other libraries, each from an entry of its own and installed by the app. An app that imports none of them downloads none of them.'
	}
];

const ID_PROP: PropDoc = {
	name: 'id',
	type: 'string',
	required: true,
	description: 'Unique within the style. Changing it recreates the entity.'
};

const SOURCE_CHILDREN_PROP: PropDoc = {
	name: 'children',
	type: 'Snippet<[{ id: string }]>',
	description: 'Layers nested here inherit this source id automatically.'
};

/** Options every tile source takes from the style specification. */
const BOUNDS_PROP: PropDoc = {
	name: 'bounds',
	type: '[west, south, east, north]',
	default: '[-180, -85.051129, 180, 85.051129]',
	description: 'The area the tiles cover. No tile outside it is requested.'
};

const SCHEME_PROP: PropDoc = {
	name: 'scheme',
	type: "'xyz' | 'tms'",
	default: "'xyz'",
	description: 'Tile row ordering: tms counts rows from the bottom.'
};

const VOLATILE_PROP: PropDoc = {
	name: 'volatile',
	type: 'boolean',
	default: 'false',
	description:
		'In the style specification, for renderers that keep tiles in a local cache. maplibre-gl accepts it and does not read it.'
};

/** The transitions of `<Sky>` and `<Light>`, one per property that has one. */
const TRANSITION_PROP: PropDoc = {
	name: '<property>-transition',
	type: 'TransitionSpecification',
	description:
		"How the property it names changes, such as color-transition: { duration, delay } in milliseconds. Unset, the style's transition."
};

/** `bind:source`, typed as the MapLibre class the component adds. */
function sourceBinding(type: string): PropDoc {
	return {
		name: 'source',
		type: `${type} | null`,
		description: `Read-only binding to MapLibre's ${type}, for the calls the component does not cover. null until the source is in the style and whenever it is out of it, as while a rebuilt style loads; a recreate and a style swap make a new instance, which it then holds. Written only when the instance changes.`
	};
}

const LAYER_PROPS: PropDoc[] = [
	ID_PROP,
	{
		name: 'source',
		type: 'string',
		description:
			'Defaults to the id of the enclosing source component. The layer waits until that source is in the style.'
	},
	{
		name: 'sourceLayer',
		type: 'string',
		description:
			'Required for vector tile sources with more than one layer. MapLibre has no setter for it, so a change adds the layer anew, in the same place.'
	},
	{ name: 'paint', type: 'object', description: 'Paint properties, pushed key by key on change.' },
	{
		name: 'layout',
		type: 'object',
		description: 'Layout properties, pushed key by key on change.'
	},
	{ name: 'filter', type: 'FilterSpecification', description: 'Applied through setFilter.' },
	{
		name: 'minzoom',
		type: 'number',
		description:
			'Lower zoom bound for the layer, changed through setLayerZoomRange. Unsetting it adds the layer anew, in the same place, since the setter cannot remove a bound.'
	},
	{
		name: 'maxzoom',
		type: 'number',
		description:
			'Upper zoom bound for the layer, changed through setLayerZoomRange. Unsetting it adds the layer anew, in the same place, since the setter cannot remove a bound.'
	},
	{
		name: 'visible',
		type: 'boolean',
		default: 'true',
		description: 'Sugar over layout.visibility.'
	},
	{
		name: 'beforeId',
		type: 'string',
		description:
			'Insert before this layer id instead of the place in the markup. Changing it moves the layer.'
	},
	{
		name: 'metadata',
		type: 'unknown',
		description:
			'Stored on the layer. Compared by value; MapLibre has no setter for it, so a change adds the layer anew, in the same place.'
	},
	{
		name: 'children',
		type: 'Snippet<[{ id: string }]>',
		description:
			'Rendered once the layer has been added, with its id, and kept while a style swap or a source recreate puts the layer back.'
	},
	{
		name: 'on<event>',
		type: '(event) => void',
		description: 'Any layer-scoped event: onclick, onmouseenter, onmouseleave, onmousemove.'
	}
];

/**
 * The hover props, on the layer types whose features MapLibre can query:
 * fill, line, circle, symbol and fill-extrusion.
 */
const HOVER_PROPS: PropDoc[] = [
	{
		name: 'hoverCursor',
		type: 'string',
		description:
			"The map's cursor while the pointer is over this layer, such as 'pointer'. Where layers with one overlap, the top-most layer's wins; whatever the canvas had comes back once the pointer is over none, leaves the map, or a finger touches it."
	},
	{
		name: 'manageHoverState',
		type: 'boolean',
		default: 'false',
		description:
			"Keeps a hover feature state on the feature under the pointer, for ['feature-state', 'hover'] in paint expressions. Only the hover key is set and removed, so a FeatureState on the same feature stays. It comes back after a style swap or a source recreate. Needs feature ids or promoteId on the source: a feature without one gets no state, reported once through onerror."
	},
	{
		name: 'hovered',
		type: 'MapGeoJSONFeature | null',
		description:
			'Read-only binding: the top-most feature of this layer under the pointer, or null. Written only when the feature changes, told by its id; without ids, on every move over the layer. Bind a variable that starts as null: one that holds undefined is not followed.'
	}
];

const HOVERABLE_LAYER_PROPS: PropDoc[] = [...LAYER_PROPS, ...HOVER_PROPS];

const HOVER_NOTE =
	'The hover props share one query of the map per pointer move with every other layer that uses them and every FeatureEvents; a layer that uses none of them costs nothing per move. Hover follows a mouse or a pen: a tap does not start one, and the pointer leaving the map or a finger touching it ends it. Two layers of one source, such as a fill and its outline, can both keep hover state: the feature keeps it while either hovers it.';

/**
 * `position` and `bind:control`. Unset, `position` is not passed, and MapLibre
 * puts the control where it puts it on its own: in `corner`.
 */
function controlProps(corner: string, where: string): PropDoc[] {
	return [
		{
			name: 'position',
			type: "'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'",
			default: corner,
			description: `Which corner the control docks to. Changing it moves the control. Unset, ${where}.`
		},
		{
			name: 'control',
			type: 'Control | null',
			description: 'Read-only binding to the underlying control, for imperative calls.'
		}
	];
}

/** For the controls MapLibre gives no corner of their own. */
const CONTROL_PROPS = controlProps(
	"'top-right'",
	"where MapLibre's addControl puts a control that names no corner"
);

/** Every control component binds its MapLibre control. */
const CONTROL_BINDINGS = ['control'];

const CONTROL_NOTE =
	'MapLibre controls take their options in the constructor and expose no setters, so changing an option recreates the control.';

function layerDoc(
	slug: string,
	name: string,
	summary: string,
	usage: string,
	extra: Partial<ComponentDoc> = {}
): ComponentDoc {
	return {
		slug,
		name,
		category: 'layers',
		summary,
		usage,
		props: LAYER_PROPS,
		notes: [
			'Layers are drawn in markup order: each goes below the next layer component after it, or on top of the style when there is none, also when it mounts later inside an {#if} or {#each}. beforeId overrides this for one layer.',
			'A beforeId that names no layer is reported through onerror once, unless a layer component with that id is mounted and waiting to be added. The layer is added on top, and moves below that layer if a layer component adds it later.',
			'Paint and layout changes are pushed property by property. Recreating a layer to change one colour would drop its tiles and restart every transition.',
			"paint and layout are typed with MapLibre's own layer specifications, so a property MapLibre adds, such as the *-layer-blend properties of 6.18, or a value, such as the blend modes 6.20 adds to them, is accepted as soon as the installed types know it. A maplibre-gl release that does not know the property or the value refuses the layer and reports it through onerror.",
			...(extra.props === HOVERABLE_LAYER_PROPS ? [HOVER_NOTE] : [])
		],
		...(extra.props === HOVERABLE_LAYER_PROPS ? { bindings: ['hovered'] } : {}),
		...extra
	};
}

export const COMPONENTS: ComponentDoc[] = [
	{
		slug: 'maplibre',
		name: 'MapLibre',
		category: 'map',
		summary:
			'Creates the map, provides context to everything below it, and keeps the camera in sync with your state.',
		usage: `<script lang="ts">
  import 'maplibre-gl/dist/maplibre-gl.css';
  import { MapLibre, NavigationControl } from 'maplibrex-svelte';

  let zoom = $state(4);
</script>

<div style="height: 400px">
  <MapLibre
    mapStyle="https://demotiles.maplibre.org/style.json"
    center={[2.17, 41.38]}
    bind:zoom
  >
    <NavigationControl />
  </MapLibre>
</div>`,
		props: [
			{
				name: 'mapStyle',
				type: 'StyleSpecification | string',
				required: true,
				description:
					'A style URL or an inline specification. Changing it swaps the style in place, also before the first style has loaded and after one failed.'
			},
			{ name: 'center', type: 'LngLatLike', description: 'Camera centre. Two-way.' },
			{ name: 'zoom', type: 'number', description: 'Camera zoom. Two-way.' },
			{ name: 'bearing', type: 'number', description: 'Camera bearing. Two-way.' },
			{ name: 'pitch', type: 'number', description: 'Camera pitch. Two-way.' },
			{
				name: 'bounds',
				type: 'LngLatBoundsLike',
				description:
					'Fitted once, on creation, in place of center and zoom, which then hold the fitted camera when bound. bearing and pitch still apply. To fit later, or to bounds that change, use FitBounds.'
			},
			{
				name: 'cameraMode',
				type: "'jump' | 'ease' | 'fly'",
				default: "'ease'",
				description: 'How prop-driven camera moves animate.'
			},
			{
				name: 'padding',
				type: 'PaddingOptions',
				description:
					'Insets the viewport, moving the vanishing point off centre. Compared by value, so an equal padding passed again leaves a camera move in flight alone. Unsetting it goes back to no padding.'
			},
			{
				name: 'minZoom',
				type: 'number',
				default: '-2',
				description:
					'The lowest zoom. Follows changes, calling setMinZoom only when the value changes. Unsetting it, like any camera limit, goes back to what options gave the map, or to the default.'
			},
			{
				name: 'maxZoom',
				type: 'number',
				default: '22',
				description: 'The highest zoom. A camera limit, like minZoom.'
			},
			{
				name: 'minPitch',
				type: 'number',
				default: '0',
				description: 'The lowest pitch. A camera limit, like minZoom.'
			},
			{
				name: 'maxPitch',
				type: 'number',
				default: '60',
				description: 'The highest pitch. A camera limit, like minZoom.'
			},
			{
				name: 'maxBounds',
				type: 'LngLatBoundsLike',
				description:
					'The area the camera stays within. A camera limit, like minZoom, compared by its corners. Longitudes from -Infinity to Infinity limit the latitude alone, which MapLibre documents from 6.16.'
			},
			{
				name: 'renderWorldCopies',
				type: 'boolean',
				default: 'true',
				description:
					'Draws copies of the world beside it when zoomed out. A camera limit, like minZoom.'
			},
			{
				name: 'interactions',
				type: 'InteractionRequest',
				description:
					"Enables or disables gesture handlers at runtime. Omitted keys are left alone. A handler whose enable takes options takes them in place of true, compared by value: { around: 'center' } for scrollZoom, touchZoomRotate and touchPitch, inertia for dragPan, and from maplibre-gl 6.15 { around: 'pointer' } or { around: 'center', movement } for dragRotate. true stands for the options the map was created with in options, or the defaults, so turning a handler off and on keeps them."
			},
			{
				name: 'options',
				type: "Partial<Omit<MapOptions, 'container' | 'style'>>",
				description:
					'Any other MapOptions, passed to the Map constructor. Read once, when the map is created: later changes have no effect. A camera limit given as a prop wins over the same key here. transformStyle given here shapes every style the map shows, also on maplibre-gl before 6.16, where MapLibre does not take it as a map option.'
			},
			{
				name: 'aria-label',
				type: 'string',
				description:
					"The map's accessible name. Like the other ARIA props it goes to MapLibre's canvas, the element that takes keyboard focus, not to the container. Unset, the canvas keeps the name MapLibre gives it: \"Map\", or options.locale['Map.Title']. Follows changes."
			},
			{
				name: 'aria-labelledby',
				type: 'string',
				description: 'Names the canvas after the element with this id, such as a visible heading.'
			},
			{
				name: 'aria-describedby',
				type: 'string',
				description:
					'Describes the canvas with the element with this id, such as a note on the keys the map takes.'
			},
			{
				name: 'role',
				type: 'AriaRole',
				default: "'region'",
				description: 'Replaces the role MapLibre gives the canvas.'
			},
			{ name: 'class', type: 'string', description: 'Applied to the map container element.' },
			{
				name: 'style',
				type: 'string',
				description: 'Inline style for the container. Give it a height.'
			},
			{
				name: 'status',
				type: "'loading' | 'ready' | 'error'",
				description:
					"Read-only binding. 'loading' until the first style is shown and while a new mapStyle loads, 'ready' once the map shows the current mapStyle, 'error' when the map could not be created or that style failed to load."
			},
			{
				name: 'error',
				type: 'Error | null',
				description: "Read-only binding: the error behind an 'error' status, otherwise null."
			},
			{
				name: 'visibleBounds',
				type: 'LngLatBoundsTuple | null',
				description:
					'Read-only binding: the bounds of what the map shows, [[west, south], [east, north]], as map.getBounds() reports them. Written once the map has loaded and each time a move ends somewhere else, not on every frame. null until the map has loaded.'
			},
			{
				name: 'ready',
				type: 'boolean',
				description:
					"Read-only binding: true from the map's first load event, the update in which status first becomes 'ready', until the map is removed. It stays true while a new style loads or after one fails."
			},
			{
				name: 'fallback',
				type: 'Snippet<[{ error: Error }]>',
				description:
					'Rendered in the map container, with the error, when the map could not be created: whenever the MapLibre Map constructor throws, as it does from maplibre-gl 6.7 in a browser without WebGL2. Not rendered when a style fails.'
			},
			{
				name: 'children',
				type: 'Snippet<[{ map: MapLibreMap }]>',
				description:
					'The sources, layers, controls and overlays on the map. Rendered once the map has been created, with the map, so never on the server, and not at all when the map could not be created.'
			},
			{
				name: 'onerror',
				type: '(event: ErrorEvent) => void',
				description:
					"MapLibre's error event, with the Error in event.error: a style, tile, sprite or glyph request that fails, a style that does not validate, and the problems the library finds in the tree. Also called once when the map cannot be created, with an event that has no target. Without a handler, these errors are written to the console."
			},
			{
				name: 'on<event>',
				type: '(event) => void',
				description: 'Any other map event: onload, onmoveend, onclick, onstyleimagemissing.'
			}
		],
		bindings: [
			'map',
			'ready',
			'status',
			'error',
			'center',
			'zoom',
			'bearing',
			'pitch',
			'visibleBounds'
		],
		notes: [
			'A map with no height renders nothing. The container fills its parent by default, so give the parent a height or pass one through style.',
			'Changing mapStyle swaps the style rather than recreating the map. Once the replacement is usable, the library puts back every source, layer, terrain and feature state in the tree, the layers in markup order, and the other style components apply themselves again.',
			'options.transformStyle shapes every style before MapLibre validates it, the first one and each mapStyle after it. It receives the style shown before, or undefined for the first style and for one that follows a style that failed to load. Leave out what your components add: the library puts it back after every change, and a source or layer the transform carries over is reported as already there when MapLibre rebuilds the style rather than diffing it. Before maplibre-gl 6.16, which takes transformStyle as a map option, the first style is loaded as it is and transformed once it has loaded.',
			'Two-way camera binding terminates by comparison, not a mutex: an update that matches where the map already is does nothing.',
			'The camera limits, minZoom, maxZoom, minPitch, maxPitch, maxBounds and renderWorldCopies, call their MapLibre setter only when their value changes, and a limit that moves the camera leaves bound camera props where it put it. Both ends of a range can change in one update: the library sets them in the order MapLibre accepts. A range MapLibre refuses, such as a minZoom above maxZoom, is reported through onerror.',
			'The map follows the size of its container by itself, also when the container is shown after display: none or changes size while hidden: there is no map.resize() to call unless options sets trackResize to false. A container with no size is measured as 400 by 300 pixels, so bounds given to a map created hidden is fitted for that size; FitBounds waits for the real one.',
			'Each camera prop you assign is a target the map keeps moving to until it gets there, so assigning zoom and then center during the animation ends at both. A gesture, or a camera call on the map, ends the move, and the props follow the map from there.',
			'onmoveend, onmove and the other camera events fire for moves made from code too, and some arrive during setup, before anyone touches the map: MapLibre jumps to the style camera when the style loads if you gave no center, zoom or bounds, and moves when the container changes size. This component also moves the map when padding changes and when center, zoom, bearing or pitch disagree with it. To react only to the person, check event.originalEvent: gestures carry the DOM event that started them, moves from code carry none.',
			'onerror receives errors MapLibre reports while the map runs, such as a failed style, tile, sprite or glyph request, with the Error in event.error, and what the library finds wrong in the tree: a beforeId naming no layer, a layer, terrain or feature state waiting for a source that no component provides once the style has loaded, or a layer with manageHoverState hovering a feature that has no id. It is also called once when the map cannot be created, with an event that has no target. Without a handler, these errors are written to the console.',
			"status tells a style that is still loading from one that failed: a style URL that cannot be fetched or a style that does not validate sets it to 'error', with the reason in error. Assigning another mapStyle, for example a fallback from onerror, loads it as usual. Tile, sprite and glyph failures do not change status.",
			'Set up the MapLibre worker before the first map is created. With Vite, add maplibreWorker() from maplibrex-svelte/vite to the Vite config and pass the workerUrl it provides through virtual:maplibrex-svelte/worker to setWorkerUrl; the home page shows the setup, and the steps without Vite. Without the worker the map and its controls appear in a production build, but every source renders as empty background.',
			'MapLibre makes its canvas the map\'s focusable element, with tabindex 0, or -1 with interactive: false, the role region and the name "Map", and leaves the container without a role or a name. aria-label, aria-labelledby, aria-describedby and role go to that canvas, and unsetting one gives back MapLibre\'s. options.locale translates the names MapLibre gives the map, its markers and its controls. See the Accessibility guide for the keys the map takes.'
		],
		examples: [
			'Display a map',
			'Fly to a location',
			'Toggle interactions',
			'Restrict map panning to an area'
		],
		demo: 'map-status'
	},
	{
		slug: 'fit-bounds',
		name: 'FitBounds',
		category: 'map',
		summary:
			'Fits the camera to bounds whenever their corners change, such as the extent of results that arrive after the map.',
		usage: `<script lang="ts">
  import { FitBounds, MapLibre, type LngLatBoundsLike } from 'maplibrex-svelte';

  // Set when the results arrive: [[west, south], [east, north]].
  let resultBounds = $state<LngLatBoundsLike>();
  let showAll = $state(0);
</script>

<button onclick={() => (showAll += 1)}>Show all results</button>

<MapLibre mapStyle="https://demotiles.maplibre.org/style.json" center={[0, 20]} zoom={1}>
  <FitBounds bounds={resultBounds} padding={40} maxZoom={12} refit={showAll} />
</MapLibre>`,
		props: [
			{
				name: 'bounds',
				type: 'LngLatBoundsLike | undefined',
				required: true,
				description:
					'What to fit the camera to. Fitted when the component mounts with bounds, and again whenever the corners change: a new array with the same corners does not fit again. undefined leaves the camera where it is, and a later value fits.'
			},
			{
				name: 'refit',
				type: 'unknown',
				description:
					'Any value. Changing it fits again to the same bounds, for a button that brings back the results after the user has moved the map.'
			},
			{
				name: 'padding',
				type: 'number | PaddingOptions',
				description:
					"Pixels kept clear around the bounds, added to the map's own padding unless absolutePadding is set."
			},
			{
				name: 'absolutePadding',
				type: 'boolean',
				default: 'false',
				description:
					"Frames the bounds within padding alone instead of padding added to the map's, and the map takes padding as its own. From maplibre-gl 6.12; on earlier releases the bounds are framed the same way and the map keeps its own padding."
			},
			{ name: 'maxZoom', type: 'number', description: 'The closest the fit zooms in.' },
			{
				name: 'linear',
				type: 'boolean',
				default: 'false',
				description: 'Eases in a straight line, as easeTo does, instead of flying, as flyTo does.'
			},
			{
				name: 'offset',
				type: 'PointLike',
				description: "Where the bounds' centre goes, in pixels from the map's centre."
			},
			{
				name: '<option>',
				type: 'FitBoundsOptions',
				description:
					"Every other option of MapLibre's fitBounds, such as bearing, pitch, duration, easing, curve or speed, passed as it is. center and zoom are left out: the fit decides them."
			}
		],
		notes: [
			'Renderless. Put it anywhere inside MapLibre, inside an {#if} to fit only while something is shown.',
			'The options are read when the camera is fitted: changing them does not fit again. Change refit to apply them at once.',
			'Before the map has loaded nothing is drawn, so a fit then goes straight to the bounds, as the bounds prop of MapLibre does. The style camera is then not applied.',
			'A fit asked for while the map container has no size, inside a hidden tab for instance, waits until it has one: MapLibre would otherwise fit for a 400 by 300 pixel viewport. A container shown in the same update as the fit is measured first.',
			'Bound center, zoom, bearing and pitch follow the fit and end at the fitted camera. A camera prop assigned while the fit is under way takes over, as any camera move does.',
			'A fit is animated as MapLibre animates it, and is instant when the browser asks for reduced motion, unless essential is set. The library adds no motion policy of its own.',
			'Like fitBounds, a fit turns the map to bearing 0 unless bearing is passed.'
		],
		examples: ['Fit a map to a bounding box', 'Fit to the bounds of a LineString'],
		demo: 'fit-bounds'
	},

	// Controls -------------------------------------------------------------
	{
		slug: 'navigation-control',
		name: 'NavigationControl',
		category: 'controls',
		summary: 'Adds the zoom in, zoom out and compass buttons.',
		usage: `<NavigationControl position="top-right" visualizePitch />`,
		props: [
			{
				name: 'showCompass',
				type: 'boolean',
				default: 'true',
				description: 'Shows the compass button.'
			},
			{
				name: 'showZoom',
				type: 'boolean',
				default: 'true',
				description: 'Shows the zoom buttons.'
			},
			{
				name: 'visualizePitch',
				type: 'boolean',
				default: 'false',
				description: 'Tilts the compass needle to reflect pitch.'
			},
			{
				name: 'visualizeRoll',
				type: 'boolean',
				default: 'true',
				description: 'Turns the compass needle to reflect roll.'
			},
			...CONTROL_PROPS
		],
		bindings: CONTROL_BINDINGS,
		notes: [CONTROL_NOTE],
		examples: ['Display map navigation controls'],
		demo: 'control-navigation'
	},
	{
		slug: 'scale-control',
		name: 'ScaleControl',
		category: 'controls',
		summary: 'Shows a scale bar in metric, imperial or nautical units.',
		usage: `<ScaleControl position="bottom-left" unit="metric" maxWidth={120} />`,
		props: [
			{
				name: 'maxWidth',
				type: 'number',
				default: '100',
				description: 'Maximum bar width in pixels.'
			},
			{
				name: 'unit',
				type: "'imperial' | 'metric' | 'nautical'",
				default: "'metric'",
				description: 'Unit system for the readout.'
			},
			...controlProps("'bottom-left'", 'the corner MapLibre gives the scale bar')
		],
		bindings: CONTROL_BINDINGS,
		notes: [CONTROL_NOTE],
		demo: 'control-scale'
	},
	{
		slug: 'geolocate-control',
		name: 'GeolocateControl',
		category: 'controls',
		summary: 'Adds a button that centres the map on the visitor.',
		usage: `<script lang="ts">
  import { GeolocateControl } from 'maplibrex-svelte';
  import type { GeolocateControl as Control } from 'maplibre-gl';

  let control = $state<Control | null>(null);
</script>

<GeolocateControl bind:control trackUserLocation />

<button onclick={() => control?.trigger()}>Locate me</button>`,
		props: [
			{
				name: 'positionOptions',
				type: 'PositionOptions',
				default: '{ enableHighAccuracy: false, maximumAge: 0, timeout: 6000 }',
				description: 'Passed straight to the browser geolocation API.'
			},
			{
				name: 'fitBoundsOptions',
				type: 'FitBoundsOptions',
				default: '{ maxZoom: 15 }',
				description: "How the camera moves to the visitor's position."
			},
			{
				name: 'trackUserLocation',
				type: 'boolean',
				default: 'false',
				description: 'Keeps following the visitor as they move.'
			},
			{
				name: 'showUserLocation',
				type: 'boolean',
				default: 'true',
				description: 'Draws a dot at the reported position.'
			},
			{
				name: 'showAccuracyCircle',
				type: 'boolean',
				default: 'true',
				description: 'Draws the accuracy circle.'
			},
			{
				name: 'zoomToUserAccuracy',
				type: 'boolean',
				default: 'true',
				description:
					'While trackUserLocation is on, lets a position update change the zoom to fit its accuracy. From maplibre-gl 6.12; earlier releases ignore it.'
			},
			{
				name: 'on<event>',
				type: '(event) => void',
				description:
					'ongeolocate, onerror, onoutofmaxbounds, ontrackuserlocationstart, ontrackuserlocationend, onuserlocationfocus, onuserlocationlostfocus.'
			},
			...CONTROL_PROPS
		],
		bindings: CONTROL_BINDINGS,
		notes: [
			CONTROL_NOTE,
			'Geolocation needs a secure context. On http:// the browser refuses the request before MapLibre sees it.',
			'Denial is a normal outcome, not an edge case. Handle onerror rather than assuming a position will arrive.'
		],
		examples: ['Locate the user'],
		demo: 'control-geolocate'
	},
	{
		slug: 'fullscreen-control',
		name: 'FullscreenControl',
		category: 'controls',
		summary: 'Adds a button that takes the map fullscreen.',
		usage: `<FullscreenControl position="top-right" />`,
		props: [
			{
				name: 'container',
				type: 'HTMLElement',
				description: 'The element to expand. Defaults to the map container.'
			},
			{
				name: 'pseudo',
				type: 'boolean',
				default: 'false',
				description:
					"Always expands with CSS, to fill the browser window, instead of the browser's fullscreen API."
			},
			{
				name: 'on<event>',
				type: '(event) => void',
				description: 'onfullscreenstart, onfullscreenend.'
			},
			...CONTROL_PROPS
		],
		bindings: CONTROL_BINDINGS,
		notes: [
			CONTROL_NOTE,
			'Entering fullscreen needs a user gesture, so it cannot be triggered from an effect.'
		],
		examples: ['View a fullscreen map'],
		demo: 'control-fullscreen'
	},
	{
		slug: 'globe-control',
		name: 'GlobeControl',
		category: 'controls',
		summary: 'Adds a button that toggles between the mercator and globe projections.',
		usage: `<GlobeControl position="top-right" />`,
		props: CONTROL_PROPS,
		bindings: CONTROL_BINDINGS,
		notes: [CONTROL_NOTE],
		examples: ['Display a globe with a vector map'],
		demo: 'control-globe'
	},
	{
		slug: 'terrain-control',
		name: 'TerrainControl',
		category: 'controls',
		summary: 'Adds a button that toggles 3D terrain for a raster-dem source.',
		usage: `<TerrainControl source="dem" exaggeration={1.5} />`,
		props: [
			{ name: 'source', type: 'string', required: true, description: 'The raster-dem source id.' },
			{ name: 'exaggeration', type: 'number', default: '1', description: 'Vertical exaggeration.' },
			...CONTROL_PROPS
		],
		bindings: CONTROL_BINDINGS,
		notes: [CONTROL_NOTE],
		examples: ['3D Terrain'],
		demo: 'control-terrain'
	},
	{
		slug: 'attribution-control',
		name: 'AttributionControl',
		category: 'controls',
		summary: 'Shows data attribution, which most tile providers require.',
		usage: `<AttributionControl compact customAttributionText={creditsFromData} />`,
		props: [
			{ name: 'compact', type: 'boolean', description: 'Collapses into an expandable button.' },
			{
				name: 'customAttribution',
				type: 'string | string[]',
				description:
					'Added alongside what the sources declare, and written as HTML, as that is. See the notes for what MapLibre removes first.'
			},
			{
				name: 'customAttributionText',
				type: 'string | string[]',
				description:
					'Credits shown as plain text, beside customAttribution. Markup in them is escaped and shows as the characters it is made of, on every maplibre-gl release. For credits you do not control.'
			},
			...controlProps("'bottom-right'", 'the corner MapLibre gives the attribution')
		],
		bindings: CONTROL_BINDINGS,
		notes: [
			CONTROL_NOTE,
			'The map adds one by default. Pass attributionControl: false through options before adding your own, or you get two.',
			'customAttribution and the attribution of every source the map draws are written as HTML, after MapLibre sanitises them with an allow list: the elements a, abbr, b, bdi, bdo, br, cite, code, del, div, em, i, img, ins, kbd, li, mark, ol, p, q, s, samp, small, span, strong, sub, sup, time, u, ul, var and wbr, the attributes alt, class, datetime, dir, height, href, hreflang, lang, referrerpolicy, rel, role, src, target, title, translate, type, width and aria-*, and href and src only with http:, https: or mailto:. On every release, links to any address and images from any address reach the page.',
			'The library requires maplibre-gl 6.11.1 or later because 6.10.0 and 6.11.0 sanitise attributions with a block list instead, which lets markup in them run script.',
			'6.20 also closes a way around the allow list: before it, a form named body could make the sanitiser skip markup and write it as it was, in a browser where a form can hide the body of the document MapLibre parses the HTML into. Chromium is not one, and there 6.11.1, 6.19 and 6.20 sanitise the same; other browsers were not checked. customAttributionText is text on every release.',
			"The library cannot show the sources' attributions as text or leave them out: MapLibre's control collects them from the style's internal state, and only for the sources in use, which no public API reports. With a style you do not trust, turn the default control off, leave this one out, and show the required credits as plain text in your own markup, or through customAttributionText."
		],
		examples: ['Change the default position for attribution'],
		demo: 'control-attribution'
	},
	{
		slug: 'logo-control',
		name: 'LogoControl',
		category: 'controls',
		summary: 'Shows the MapLibre logo.',
		usage: `<LogoControl position="bottom-left" compact />`,
		props: [
			{ name: 'compact', type: 'boolean', description: 'Uses the condensed mark.' },
			...controlProps("'bottom-left'", 'the corner MapLibre gives the logo')
		],
		bindings: CONTROL_BINDINGS,
		notes: [CONTROL_NOTE],
		demo: 'control-logo'
	},
	{
		slug: 'custom-control',
		name: 'CustomControl',
		category: 'controls',
		summary: 'Puts your own markup in a control slot, styled like a native control.',
		usage: `<CustomControl position="top-left">
  <button type="button" onclick={() => (zoom = 4)}>Reset zoom</button>
</CustomControl>`,
		props: [
			{
				name: 'position',
				type: 'ControlPosition',
				default: "'top-right'",
				description:
					"Which corner the control docks to. Changing it moves the control. The default is the corner MapLibre's addControl uses for a control that names none."
			},
			{ name: 'class', type: 'string', description: 'Added next to the maplibregl-ctrl class.' },
			{
				name: 'children',
				type: 'Snippet<[{ map: MapLibreMap }]>',
				required: true,
				description: 'Your control markup. Receives the map.'
			}
		],
		notes: [
			'The snippet is rendered into a hidden holder and MapLibre relocates that node into its control container. Svelte keeps owning it, so the content stays reactive after the move.'
		],
		demo: 'control-custom'
	},
	{
		slug: 'control',
		name: 'Control',
		category: 'controls',
		summary: 'Mounts any third-party IControl, for anything the typed wrappers do not cover.',
		usage: `<Control
  factory={(options) => new SomeVendorControl(options)}
  options={{ apiKey }}
  position="top-left"
/>`,
		props: [
			{
				name: 'factory',
				type: '(options) => IControl',
				required: true,
				description: 'Called once per mount. A factory, so nothing is built on the server.'
			},
			{ name: 'options', type: 'unknown', required: true, description: 'Passed to the factory.' },
			...controlProps(
				"the control's own",
				"the corner the control's getDefaultPosition() returns, or top-right for one without it"
			),
			{
				name: 'on<event>',
				type: '(event) => void',
				description:
					"Handlers for the control's own events, onfoo for its foo event, attached when the control has an on method, as MapLibre's evented controls do."
			}
		],
		bindings: CONTROL_BINDINGS,
		notes: [
			'Options are compared by a stable key, so key order is not treated as a change. A real change recreates the control.'
		],
		demo: 'control-generic'
	},

	// Sources --------------------------------------------------------------
	{
		slug: 'geojson-source',
		name: 'GeoJSONSource',
		category: 'sources',
		summary: 'Feeds a layer from GeoJSON, inline or from a URL, with clustering if you want it.',
		usage: `<GeoJSONSource id="cities" data={featureCollection}>
  <CircleLayer id="cities-dots" paint={{ 'circle-radius': 6 }} />
</GeoJSONSource>`,
		props: [
			ID_PROP,
			{
				name: 'data',
				type: 'GeoJSON | string',
				required: true,
				description:
					'Inline GeoJSON or a URL. Compared by reference: a new value calls setData, a mutation in place does not reach the map.'
			},
			{
				name: 'cluster',
				type: 'boolean',
				default: 'false',
				description: 'Groups nearby points into cluster features.'
			},
			{
				name: 'clusterRadius',
				type: 'number',
				default: '50',
				description: 'Cluster radius in pixels.'
			},
			{
				name: 'clusterMaxZoom',
				type: 'number',
				description:
					'The last zoom at which points are clustered. Unset, one less than maxzoom, so that points are never clustered at the deepest zoom.'
			},
			{
				name: 'clusterMinPoints',
				type: 'number',
				default: '2',
				description: 'The fewest points that make a cluster.'
			},
			{
				name: 'clusterProperties',
				type: 'object',
				description:
					'Properties computed over the points of each cluster, as { name: [operator, mapExpression] }, such as a sum.'
			},
			{
				name: 'promoteId',
				type: 'string | object',
				description: 'Uses a property as the feature id, which feature state and updateData need.'
			},
			{
				name: 'generateId',
				type: 'boolean',
				default: 'false',
				description:
					'Gives each feature its index in the collection as its id, replacing any id it had.'
			},
			{
				name: 'filter',
				type: 'FilterSpecification',
				description: 'Leaves out the features that do not match, before any layer draws them.'
			},
			{
				name: 'maxzoom',
				type: 'number',
				default: '18',
				description: 'The highest zoom MapLibre makes tiles of the data for.'
			},
			{
				name: 'buffer',
				type: 'number',
				default: '128',
				description:
					'How far beyond each tile edge the data is kept, from 0 to 512, the width of a tile. More draws fewer artifacts at the edges, and costs more.'
			},
			{
				name: 'tolerance',
				type: 'number',
				default: '0.375',
				description: 'How much lines and polygons are simplified. Higher is simpler and faster.'
			},
			{
				name: 'lineMetrics',
				type: 'boolean',
				default: 'false',
				description: 'Measures distance along lines, which line-gradient needs.'
			},
			{ name: 'attribution', type: 'string', description: 'Shown by the attribution control.' },
			SOURCE_CHILDREN_PROP,
			sourceBinding('GeoJSONSource')
		],
		bindings: ['source'],
		notes: [
			'A data change calls setData, and a change to cluster, clusterRadius or clusterMaxZoom calls setClusterOptions; both keep the source and its layers. Unsetting clusterRadius or clusterMaxZoom, changing data and cluster options at once, or changing any other option recreates the source, which takes its layers out and puts them back where they were.',
			'data is compared by reference and never walked, so replace it rather than mutate it. A new object calls setData even when it is equal to the old one. A mutation in place, such as features.push on a $state object, keeps the reference and never reaches the map; $state.raw suits data you replace.',
			'For a large collection, updateData on the instance from bind:source sends a diff instead. It needs an id on every feature, or promoteId; without them MapLibre reports an error through onerror. The library does not see a diff: when it sends data again, after a new data, a recreate or a style swap, a diff that data does not hold is gone.',
			'updateGeoJSON(source, data, diff), exported by the package, keeps data in step: it sends the diff with updateData and, once MapLibre has applied it, applies the same diff to data in place, which is not sent, as it is compared by reference. Not before: MapLibre reads the data it was given to tell which tiles to draw again, and a feature moved there first stays drawn at its old place too. It resolves to false, with data as it was, when MapLibre refuses the diff, whose reason reaches onerror; while bind:source is null it changes data alone. data must be a FeatureCollection. The GeoJSON data guide shows it.',
			'Feature state needs feature ids. Set them on the features, or map a property with promoteId.',
			'To zoom into a clicked cluster, take the click with a FeatureEvents on the cluster layer, ask the source from bind:source for getClusterExpansionZoom with the cluster_id property of the feature, and assign the result to a bound zoom, with the feature coordinates to a bound center. getClusterLeaves lists the points of a cluster the same way. The demo does both, without bind:map.'
		],
		examples: [
			'Add a GeoJSON line',
			'Draw GeoJSON points',
			'Create and style clusters',
			'Add live realtime data'
		],
		demo: 'clusters'
	},
	{
		slug: 'vector-source',
		name: 'VectorSource',
		category: 'sources',
		summary: 'Feeds layers from vector tiles, by TileJSON url or explicit tile template.',
		usage: `<VectorSource id="basemap" url="https://demotiles.maplibre.org/tiles/tiles.json">
  <LineLayer id="roads" sourceLayer="transportation" paint={{ 'line-color': '#888' }} />
</VectorSource>`,
		props: [
			ID_PROP,
			{ name: 'url', type: 'string', description: 'A TileJSON endpoint.' },
			{
				name: 'tiles',
				type: 'string[]',
				description: 'Tile URL templates, if you have no TileJSON.'
			},
			{
				name: 'minzoom',
				type: 'number',
				default: '0',
				description: 'Lowest zoom the tiles cover.'
			},
			{
				name: 'maxzoom',
				type: 'number',
				default: '22',
				description: 'Highest zoom the tiles cover. Deeper zooms draw from these tiles.'
			},
			BOUNDS_PROP,
			SCHEME_PROP,
			{ name: 'attribution', type: 'string', description: 'Shown by the attribution control.' },
			{
				name: 'promoteId',
				type: 'string | object',
				description:
					'Uses a property as the feature id, in every source layer, or per source layer as { layer: property }.'
			},
			{
				name: 'encoding',
				type: "'mvt' | 'mlt'",
				default: "'mvt'",
				description: 'The tile format: Mapbox Vector Tiles, or MapLibre Tiles.'
			},
			{
				name: 'sparse',
				type: 'boolean',
				default: 'false',
				description:
					'Experimental. Draws a tile the tileset does not have from a tile of a lower zoom. From maplibre-gl 6.17.'
			},
			VOLATILE_PROP,
			SOURCE_CHILDREN_PROP,
			sourceBinding('VectorTileSource')
		],
		bindings: ['source'],
		notes: [
			'Layers on a vector source almost always need sourceLayer.',
			'Changing tiles calls setTiles and changing url calls setUrl, which keep the source and its layers. Changing both at once, removing one, or changing any other option recreates the source, which takes its layers out and puts them back where they were.',
			'A change made while tiles load calls the setter once more when they have: MapLibre would otherwise keep what the old URL gave in a tile that was loading. The tiles in view are then requested twice.'
		],
		examples: ['Add a vector tile source', 'PMTiles source and protocol'],
		demo: 'source-vector'
	},
	{
		slug: 'raster-source',
		name: 'RasterSource',
		category: 'sources',
		summary: 'Feeds a raster layer from image tiles, including WMS endpoints.',
		usage: `<RasterSource
  id="satellite"
  tiles={['https://example.com/{z}/{x}/{y}.png']}
  tileSize={256}
>
  <RasterLayer id="satellite-layer" />
</RasterSource>`,
		props: [
			ID_PROP,
			{ name: 'tiles', type: 'string[]', description: 'Tile URL templates.' },
			{
				name: 'url',
				type: 'string',
				description: 'A TileJSON endpoint, as an alternative to tiles.'
			},
			{
				name: 'tileSize',
				type: 'number',
				default: '512',
				description: 'Tile edge length in pixels.'
			},
			{
				name: 'minzoom',
				type: 'number',
				default: '0',
				description: 'Lowest zoom the tiles cover.'
			},
			{
				name: 'maxzoom',
				type: 'number',
				default: '22',
				description: 'Highest zoom the tiles cover. Deeper zooms draw from these tiles.'
			},
			BOUNDS_PROP,
			SCHEME_PROP,
			{ name: 'attribution', type: 'string', description: 'Shown by the attribution control.' },
			VOLATILE_PROP,
			SOURCE_CHILDREN_PROP,
			sourceBinding('RasterTileSource')
		],
		bindings: ['source'],
		notes: [
			'Changing tiles calls setTiles and changing url calls setUrl, which keep the source and its layers. Changing both at once, removing one, or changing any other option recreates the source, which takes its layers out and puts them back where they were.',
			'A change made while tiles load calls the setter once more when they have: MapLibre would otherwise keep what the old URL gave in a tile that was loading. The tiles in view are then requested twice.'
		],
		examples: ['Add a raster tile source', 'Add a WMS source', 'Add a COG raster source'],
		demo: 'source-raster'
	},
	{
		slug: 'raster-dem-source',
		name: 'RasterDEMSource',
		category: 'sources',
		summary: 'Feeds elevation data for terrain, hillshade and color relief.',
		usage: `<RasterDEMSource id="dem" url={terrainTileJson} encoding="terrarium">
  <Terrain exaggeration={1.5} />
  <HillshadeLayer id="hills" />
</RasterDEMSource>`,
		props: [
			ID_PROP,
			{ name: 'url', type: 'string', description: 'A TileJSON endpoint.' },
			{ name: 'tiles', type: 'string[]', description: 'Tile URL templates.' },
			{
				name: 'encoding',
				type: "'terrarium' | 'mapbox' | 'custom'",
				default: "'mapbox'",
				description:
					'How elevation is packed into the RGB channels. Getting this wrong gives you noise.'
			},
			{
				name: 'tileSize',
				type: 'number',
				default: '512',
				description: 'Tile edge length in pixels.'
			},
			{
				name: 'redFactor, greenFactor, blueFactor',
				type: 'number',
				default: '1',
				description:
					"With encoding 'custom', the elevation is red × redFactor + green × greenFactor + blue × blueFactor − baseShift."
			},
			{
				name: 'baseShift',
				type: 'number',
				default: '0',
				description: "With encoding 'custom', subtracted from the decoded elevation."
			},
			{
				name: 'minzoom',
				type: 'number',
				default: '0',
				description: 'Lowest zoom the tiles cover.'
			},
			{
				name: 'maxzoom',
				type: 'number',
				default: '22',
				description: 'Highest zoom the tiles cover. Deeper zooms draw from these tiles.'
			},
			BOUNDS_PROP,
			{ name: 'attribution', type: 'string', description: 'Shown by the attribution control.' },
			VOLATILE_PROP,
			SOURCE_CHILDREN_PROP,
			sourceBinding('RasterDEMTileSource')
		],
		bindings: ['source'],
		notes: [
			'Terrain and Hillshade nested here inherit this source id, and both can read the same source at once.',
			'Only Terrain changes the height of the ground. HillshadeLayer has a paint property called hillshade-exaggeration, but it deepens the shading and moves nothing — the name misleads almost everyone the first time.',
			'Getting encoding wrong does not fail. Let the TileJSON declare it when it can.',
			'Changing tiles calls setTiles and changing url calls setUrl, which keep the source and its layers. Changing both at once, removing one, or changing any other option recreates the source, which takes its layers out and puts them back where they were.',
			'A change made while tiles load calls the setter once more when they have: MapLibre would otherwise keep what the old URL gave in a tile that was loading. The tiles in view are then requested twice.',
			'For contour lines from the same DEM tiles, <ContourProtocol> from maplibrex-svelte/contour hands this source a tile URL that shares its cache with the contours, so each tile is fetched once.'
		],
		examples: ['3D Terrain', 'Add a hillshade layer', 'Add a color relief layer'],
		demo: 'source-raster-dem'
	},
	{
		slug: 'image-source',
		name: 'ImageSource',
		category: 'sources',
		summary: 'Pins a single image to four map coordinates.',
		usage: `<ImageSource
  id="overlay"
  url="/floorplan.png"
  coordinates={[[-80.4, 25.9], [-80.3, 25.9], [-80.3, 25.8], [-80.4, 25.8]]}
>
  <RasterLayer id="overlay-layer" />
</ImageSource>`,
		props: [
			ID_PROP,
			{ name: 'url', type: 'string', required: true, description: 'The image to place.' },
			{
				name: 'coordinates',
				type: '[[number, number], [number, number], [number, number], [number, number]]',
				required: true,
				description: 'Corners in clockwise order, starting top-left.'
			},
			SOURCE_CHILDREN_PROP,
			sourceBinding('ImageSource')
		],
		bindings: ['source'],
		notes: [
			'Changing coordinates calls setCoordinates, and changing url calls updateImage, with the new coordinates if they changed too; both keep the source and its layers. Removing url recreates the source.'
		],
		examples: ['Animate a series of images'],
		demo: 'source-image'
	},
	{
		slug: 'video-source',
		name: 'VideoSource',
		category: 'sources',
		summary: 'Pins a video to four map coordinates.',
		usage: `<VideoSource
  id="clip"
  urls={['/clip.mp4', '/clip.webm']}
  coordinates={corners}
>
  <RasterLayer id="clip-layer" />
</VideoSource>`,
		props: [
			ID_PROP,
			{
				name: 'urls',
				type: 'string[]',
				required: true,
				description: 'One url per encoding, in preference order.'
			},
			{
				name: 'coordinates',
				type: 'number[][]',
				required: true,
				description: 'Corners in clockwise order, starting top-left.'
			},
			SOURCE_CHILDREN_PROP,
			sourceBinding('VideoSource')
		],
		bindings: ['source'],
		notes: [
			'Changing coordinates calls setCoordinates, which keeps the source and its layers. Changing urls recreates the source.'
		],
		examples: ['Add a video'],
		demo: 'source-video'
	},
	{
		slug: 'canvas-source',
		name: 'CanvasSource',
		category: 'sources',
		summary: 'Pins a live canvas to four map coordinates, redrawn as you paint into it.',
		usage: `<CanvasSource id="paint" canvas={canvasElement} coordinates={corners} animate>
  <RasterLayer id="paint-layer" />
</CanvasSource>`,
		props: [
			ID_PROP,
			{
				name: 'canvas',
				type: 'string | HTMLCanvasElement',
				required: true,
				description: 'The canvas element, or its DOM id.'
			},
			{
				name: 'coordinates',
				type: 'number[][]',
				required: true,
				description: 'Corners in clockwise order, starting top-left.'
			},
			{
				name: 'animate',
				type: 'boolean',
				default: 'true',
				description: 'Re-reads the canvas every frame. Turn it off for a static drawing.'
			},
			SOURCE_CHILDREN_PROP,
			sourceBinding('CanvasSource')
		],
		bindings: ['source'],
		notes: [
			'Changing coordinates calls setCoordinates, which keeps the source and its layers. Changing canvas or animate recreates the source.'
		],
		examples: ['Add a canvas source'],
		demo: 'source-canvas'
	},
	{
		slug: 'source',
		name: 'Source',
		category: 'sources',
		summary: 'Takes a raw source specification, for anything the typed wrappers do not cover.',
		usage: `<Source id="custom" spec={{ type: 'geojson', data: featureCollection }}>
  <CircleLayer id="custom-dots" />
</Source>`,
		props: [
			ID_PROP,
			{
				name: 'spec',
				type: 'SourceSpecification | CanvasSourceSpecification',
				required: true,
				description: 'The raw specification handed to addSource.'
			},
			SOURCE_CHILDREN_PROP,
			sourceBinding('Source')
		],
		bindings: ['source'],
		notes: [
			'This is what every typed source wrapper delegates to, so the update behaviour is identical.'
		],
		demo: 'source-raw'
	},

	// Layers ---------------------------------------------------------------
	layerDoc(
		'fill-layer',
		'FillLayer',
		'Fills polygons with a colour, pattern or data-driven expression.',
		`<FillLayer
  id="districts"
  paint={{ 'fill-color': ['get', 'colour'], 'fill-opacity': 0.6 }}
/>`,
		{
			props: HOVERABLE_LAYER_PROPS,
			examples: [
				'Add a GeoJSON polygon',
				'Add a pattern to a polygon',
				'Visualize population density'
			],
			demo: 'layer-style'
		}
	),
	layerDoc(
		'line-layer',
		'LineLayer',
		'Draws lines, with width, dash and gradient driven by data or zoom.',
		`<LineLayer
  id="routes"
  layout={{ 'line-cap': 'round' }}
  paint={{ 'line-color': '#0f766e', 'line-width': 3 }}
/>`,
		{
			props: HOVERABLE_LAYER_PROPS,
			examples: [
				'Add a GeoJSON line',
				'Style lines with a data-driven property',
				'Create a gradient line using an expression'
			],
			demo: 'layer-line'
		}
	),
	layerDoc(
		'circle-layer',
		'CircleLayer',
		'Draws points as circles, the fastest way to put data on a map.',
		`<CircleLayer
  id="cities"
  paint={{ 'circle-radius': 6, 'circle-color': '#0f766e', 'circle-stroke-width': 2 }}
/>`,
		{
			props: HOVERABLE_LAYER_PROPS,
			examples: ['Draw GeoJSON points', 'Create and style clusters'],
			demo: 'geojson'
		}
	),
	layerDoc(
		'symbol-layer',
		'SymbolLayer',
		'Draws icons and text labels, with collision handling.',
		`<SymbolLayer
  id="labels"
  layout={{ 'icon-image': 'marker', 'text-field': ['get', 'name'], 'text-offset': [0, 1.2] }}
/>`,
		{
			props: HOVERABLE_LAYER_PROPS,
			notes: [
				'Paint and layout changes are pushed property by property.',
				'icon-image refers to an image registered with the Image component or shipped in the style sprite.',
				'text-field needs the style to declare glyphs, or nothing renders.',
				HOVER_NOTE
			],
			examples: [
				'Add an icon to the map',
				'Variable label placement',
				'Filter symbols by text input'
			],
			demo: 'image'
		}
	),
	layerDoc(
		'heatmap-layer',
		'HeatmapLayer',
		'Renders point density as a heat surface.',
		`<HeatmapLayer
  id="density"
  paint={{ 'heatmap-radius': 20, 'heatmap-intensity': 1 }}
/>`,
		{
			examples: [
				'Create a heatmap layer',
				'Create a Heatmap layer on a globe with terrain elevation'
			],
			demo: 'layer-heatmap'
		}
	),
	layerDoc(
		'fill-extrusion-layer',
		'FillExtrusionLayer',
		'Extrudes polygons into 3D volumes, the usual way to show buildings.',
		`<FillExtrusionLayer
  id="buildings"
  paint={{
    'fill-extrusion-height': ['get', 'height'],
    'fill-extrusion-opacity': 0.8
  }}
/>`,
		{
			props: HOVERABLE_LAYER_PROPS,
			examples: [
				'Display buildings in 3D',
				'Extrude polygons for 3D indoor mapping',
				'Fill extrusion rounded corners'
			],
			demo: 'layer-extrusion'
		}
	),
	layerDoc(
		'raster-layer',
		'RasterLayer',
		'Draws a raster, image, video or canvas source.',
		`<RasterLayer id="satellite" paint={{ 'raster-opacity': 0.8 }} />`,
		{ examples: ['Display a satellite map', 'Add a WMS source'], demo: 'source-raster' }
	),
	layerDoc(
		'hillshade-layer',
		'HillshadeLayer',
		'Shades terrain from a raster-dem source to show relief, with no pitch required.',
		`<RasterDEMSource id="dem" url={terrainTileJson}>
  <HillshadeLayer id="hills" paint={{ 'hillshade-exaggeration': 0.6 }} />
</RasterDEMSource>`,
		{
			notes: [
				'Paint and layout changes are pushed property by property.',
				'hillshade-exaggeration deepens the shading; it does not raise the ground. Use Terrain for height — the two can read the same source at once.'
			],
			examples: ['Add a hillshade layer', 'Add a multidirectional hillshade layer'],
			demo: 'source-raster-dem'
		}
	),
	layerDoc(
		'color-relief-layer',
		'ColorReliefLayer',
		'Colours terrain by elevation from a raster-dem source.',
		`<ColorReliefLayer
  id="relief"
  paint={{ 'color-relief-color': ['interpolate', ['linear'], ['elevation'], 0, '#0a0', 3000, '#fff'] }}
/>`,
		{ examples: ['Add a color relief layer'], demo: 'layer-color-relief' }
	),
	layerDoc(
		'background-layer',
		'BackgroundLayer',
		'Paints the area behind every other layer. The only layer with no source.',
		`<BackgroundLayer id="bg" paint={{ 'background-color': '#0b1220' }} />`,
		{
			// Background layers take no source and, per the style spec, no filter.
			props: LAYER_PROPS.filter((prop) => !['source', 'sourceLayer', 'filter'].includes(prop.name)),
			notes: [
				'The only layer type that needs no source. Any other layer can also sit directly under the map, as long as you pass its source prop.'
			],
			demo: 'layer-background'
		}
	),
	{
		slug: 'custom-layer',
		name: 'CustomLayer',
		category: 'layers',
		summary: 'Mounts your own WebGL layer — three.js, babylon.js, or raw GL.',
		usage: `<script lang="ts">
  import type { CustomLayerInterface } from 'maplibrex-svelte';

  const layer: CustomLayerInterface = {
    id: 'my-gl-layer',
    type: 'custom',
    onAdd(map, gl) { /* compile shaders, upload buffers */ },
    render(gl, args) {
      gl.useProgram(program);
      // v6: take the matrix from the projection data, not from
      // args.modelViewProjectionMatrix.
      gl.uniformMatrix4fv(matrix, false, args.defaultProjectionData.mainMatrix);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
</script>

<CustomLayer {layer} beforeId="labels" />`,
		props: [
			{
				name: 'layer',
				type: 'CustomLayerInterface',
				required: true,
				description: 'Your layer. MapLibre calls its onAdd, render and onRemove hooks.'
			},
			{
				name: 'beforeId',
				type: 'string',
				description:
					'Insert before this layer id instead of the place in the markup. Changing it moves the layer.'
			}
		],
		notes: [
			'MapLibre owns the rendering hooks; this component owns when the layer is in the style, including re-adding it after a style swap, and keeps it in markup order among the other layers.',
			'Use args.defaultProjectionData.mainMatrix for your projection uniform. v6 moved it there so one layer works under both mercator and globe; the older args.modelViewProjectionMatrix still exists, compiles, and draws nothing you can see.',
			'A shader that fails to compile is silent — the draw call just produces nothing. Check COMPILE_STATUS and LINK_STATUS, or you will debug geometry that was never the problem.',
			'Position vertices in mercator units from MercatorCoordinate.fromLngLat, so they stay pinned as the map moves.'
		],
		examples: [
			'Add a custom style layer',
			'Add a 3D model using three.js',
			'Add a simple custom layer on a globe'
		],
		demo: 'layer-custom'
	},
	{
		slug: 'layer',
		name: 'Layer',
		category: 'layers',
		summary: 'Takes a layer type as a prop, for generated or dynamic layer stacks.',
		usage: `<Layer id="generated" type={layerType} paint={paintForType} />`,
		props: [
			{
				name: 'type',
				type: "LayerSpecification['type']",
				required: true,
				description: 'Which kind of layer to create.'
			},
			...HOVERABLE_LAYER_PROPS
		],
		notes: [
			'This is what every typed layer wrapper delegates to. Prefer the typed wrappers: they narrow paint and layout to the properties that layer type actually has.',
			'The hover props do something only for the types whose features MapLibre can query: fill, line, circle, symbol and fill-extrusion.'
		],
		bindings: ['hovered'],
		demo: 'layer-generic'
	},

	// Overlays -------------------------------------------------------------
	{
		slug: 'marker',
		name: 'Marker',
		category: 'overlays',
		summary: 'Anchors a pin, or your own markup, to a coordinate.',
		usage: `<!-- Default pin. A nested Popup attaches to it and leaves the pin alone. -->
<Marker bind:lngLat={position} draggable color="#b91c1c">
  <Popup>
    <strong>Drag me</strong>
  </Popup>
</Marker>

<!-- Your own markup instead of the pin. -->
<Marker lngLat={position}>
  {#snippet content()}
    <div class="chip">Custom</div>
  {/snippet}
</Marker>`,
		props: [
			{
				name: 'lngLat',
				type: 'LngLatLike',
				required: true,
				description: 'Where the marker sits. Two-way.'
			},
			{
				name: 'draggable',
				type: 'boolean',
				default: 'false',
				description: 'Lets the visitor move it.'
			},
			{
				name: 'color',
				type: 'string',
				description: 'Fill of the default pin. Ignored when content replaces the pin.'
			},
			{ name: 'scale', type: 'number', default: '1', description: 'Size of the default pin.' },
			{
				name: 'anchor',
				type: 'PositionAnchor',
				default: "'center'",
				description: 'Which part sits on the point.'
			},
			{ name: 'offset', type: 'PointLike', description: 'Pixel offset from the anchor.' },
			{
				name: 'rotation',
				type: 'number',
				default: '0',
				description: 'Rotation in degrees, clockwise, relative to rotationAlignment.'
			},
			{
				name: 'rotationAlignment',
				type: "'map' | 'viewport' | 'auto'",
				default: "'auto'",
				description:
					"'map' keeps the rotation relative to the map as it turns; 'viewport' and 'auto' relative to the screen."
			},
			{
				name: 'pitchAlignment',
				type: "'map' | 'viewport' | 'auto'",
				default: "'auto'",
				description:
					"'map' lays the marker on the plane of the map, 'viewport' keeps it facing the screen, and 'auto' follows rotationAlignment."
			},
			{ name: 'opacity', type: 'string | number', default: '1', description: 'Marker opacity.' },
			{
				name: 'opacityWhenCovered',
				type: 'string | number',
				default: '0.2',
				description: 'Marker opacity while 3D terrain hides its point.'
			},
			{
				name: 'subpixelPositioning',
				type: 'boolean',
				default: 'false',
				description: 'Places the marker without rounding to whole pixels, for smoother movement.'
			},
			{
				name: 'clickTolerance',
				type: 'number',
				description:
					"How many pixels the pointer may move during a click on the marker before it counts as a drag. Unset, the map's clickTolerance."
			},
			{
				name: 'className',
				type: 'string',
				description:
					'Space-separated classes MapLibre adds to the marker element, the default pin or your content.'
			},
			{
				name: 'class',
				type: 'string',
				description: 'Classes on the element that holds content. Not used without content.'
			},
			{
				name: 'content',
				type: 'Snippet<[{ marker: Marker }]>',
				description:
					'Replaces the default pin with your own markup. Only this becomes the marker element.'
			},
			{
				name: 'children',
				type: 'Snippet',
				description:
					'Components that attach to this marker, such as a nested Popup. They render no marker DOM.'
			},
			{
				name: 'aria-label',
				type: 'string',
				description:
					"The marker's accessible name, on the marker element. Unset, a default pin keeps MapLibre's own, \"Map marker\" or options.locale['Marker.Title'], and content has none."
			},
			{
				name: 'role',
				type: 'AriaRole',
				description:
					'On the marker element. Unset, a default pin keeps the role MapLibre gives it, button while draggable or with a popup and img otherwise, and content has none.'
			},
			{
				name: 'tabindex',
				type: 'number',
				description:
					'Makes the marker element focusable, which MapLibre does itself only for a marker with a popup and a draggable default pin. While it is set, Enter and Space pressed on the marker call onclick and open or close a nested Popup, as a click does.'
			},
			{
				name: 'on<event>',
				type: '(event) => void',
				description: 'onclick, ondragstart, ondrag, ondragend.'
			}
		],
		bindings: ['lngLat', 'marker'],
		notes: [
			'Only the content snippet replaces the pin. Nesting a Popup leaves the default pin intact — deciding this from children instead once produced an invisible 0x0 marker for exactly the documented pattern.',
			'With draggable, bind:lngLat reflects the drag as it happens.',
			'Markers are DOM, not WebGL. Hundreds are fine; for thousands, FeatureMarkers renders those in view of a GeoJSON source, and a CircleLayer or SymbolLayer draws any number. The Many markers guide has measured numbers.',
			'offset, draggable, rotation, rotationAlignment, pitchAlignment, opacity, opacityWhenCovered and subpixelPositioning change in place, and unsetting one goes back to the default MapLibre uses without it. color, scale, anchor, className and clickTolerance have no setter upstream, so changing or unsetting one builds a new marker.',
			"aria-label, role and tabindex change in place, so a focused marker keeps focus. Setting one that was unset, or unsetting one, builds a new marker: MapLibre leaves an attribute alone only when the element has it before the marker is added, and unset, a default pin gets MapLibre's own back.",
			"Enter and Space from tabindex are not a click on the map: the map's onclick and FeatureEvents do not see them. A key pressed on something focusable inside the content is left to it. With a nested Popup, make the marker focusable with tabindex rather than putting a button in the content: MapLibre opens the popup on the key and closes it on the button's click. See the Accessibility guide."
		],
		examples: [
			'Add a default marker',
			'Add custom icons with Markers',
			'Create a draggable Marker'
		],
		guides: ['many-markers', 'accessibility'],
		demo: 'marker-popup'
	},
	{
		slug: 'popup',
		name: 'Popup',
		category: 'overlays',
		summary: 'Shows a bubble at a coordinate, or attached to a marker.',
		usage: `<!-- Attached to a marker: the marker owns opening and closing -->
<Marker lngLat={position}>
  <Popup>
    <strong>Hello</strong>
  </Popup>
</Marker>

<!-- Standalone: you own it -->
<Popup lngLat={position} bind:open>
  <strong>Hello</strong>
</Popup>`,
		props: [
			{
				name: 'lngLat',
				type: 'LngLatLike',
				description: 'Where the popup anchors. Ignored inside a Marker.'
			},
			{
				name: 'open',
				type: 'boolean',
				default: 'false',
				description: 'Opens and closes it. Two-way.'
			},
			{
				name: 'closeButton',
				type: 'boolean',
				default: 'true',
				description: 'Shows the close button.'
			},
			{
				name: 'closeOnClick',
				type: 'boolean',
				default: 'true',
				description: 'Closes on a map click.'
			},
			{
				name: 'closeOnMove',
				type: 'boolean',
				default: 'false',
				description: 'Closes when the map moves.'
			},
			{
				name: 'focusAfterOpen',
				type: 'boolean',
				default: 'true',
				description: 'Moves focus to the first focusable element in the popup when it opens.'
			},
			{
				name: 'anchor',
				type: 'PositionAnchor',
				description: 'Which edge points at the coordinate.'
			},
			{ name: 'offset', type: 'Offset', description: 'Pixel offset from the anchor.' },
			{
				name: 'maxWidth',
				type: 'string',
				default: "'240px'",
				description: 'CSS max-width of the bubble.'
			},
			{
				name: 'padding',
				type: 'PaddingOptions',
				description: 'Pixels from the edges of the map container that the popup keeps clear of.'
			},
			{
				name: 'subpixelPositioning',
				type: 'boolean',
				default: 'false',
				description: 'Places the popup without rounding to whole pixels, for smoother movement.'
			},
			{
				name: 'locationOccludedOpacity',
				type: 'number | string',
				description: 'The opacity of the popup while its point is behind the globe.'
			},
			{
				name: 'className',
				type: 'string',
				description: 'Space-separated classes added to the popup container.'
			},
			{ name: 'children', type: 'Snippet<[{ popup: Popup }]>', description: 'The popup content.' },
			{ name: 'on<event>', type: '(event) => void', description: 'onopen, onclose.' }
		],
		bindings: ['open', 'popup'],
		notes: [
			'Nested inside a Marker, the marker handles open and close on click. Standalone, the open prop drives it.',
			'bind:open stays truthful after a close button click or a closeOnClick, because the popup reports its own state back.',
			'closeButton, closeOnClick, closeOnMove, focusAfterOpen, anchor and locationOccludedOpacity have no setter upstream, so changing one builds a new popup. An open popup stays open, bind:open does not change, and onclose is not called.',
			'className changes in place, and the popup keeps it when it opens again.',
			'The close button comes last in the popup and is labelled "Close popup", or options.locale[\'Popup.Close\']. MapLibre gives a popup no role, does not close it on Escape, and does not move focus when it closes.',
			'maxWidth, offset, padding and subpixelPositioning change in place, and unsetting one goes back to the default MapLibre uses without it. Unsetting lngLat leaves a standalone popup where it was, as MapLibre has no default position.'
		],
		examples: [
			'Display a popup',
			'Display a popup on click',
			'Attach a popup to a marker instance'
		],
		demo: 'marker-popup'
	},
	{
		slug: 'feature-markers',
		name: 'FeatureMarkers',
		category: 'overlays',
		summary:
			'Renders a snippet as a marker for each point of a GeoJSON source in view, and a snippet of its own for each cluster.',
		usage: `<GeoJSONSource id="shops" data={shops} cluster>
  <FeatureMarkers>
    {#snippet marker(feature)}
      <span class="chip">{feature.properties.name}</span>
    {/snippet}
    {#snippet cluster(feature, { count, expand })}
      <button type="button" onclick={expand}>{count}</button>
    {/snippet}
  </FeatureMarkers>
</GeoJSONSource>`,
		props: [
			{
				name: 'marker',
				type: 'Snippet<[GeoJSONFeature]>',
				description:
					'The content of the marker of a feature that is not a cluster. Unset, those get no marker.'
			},
			{
				name: 'cluster',
				type: 'Snippet<[GeoJSONFeature, MarkerCluster]>',
				description:
					'The content of the marker of a cluster, with { count, expand }: its number of points, and a function that moves the camera to it at the zoom at which it splits. Unset, clusters get no marker.'
			},
			{
				name: 'key',
				type: '(feature: GeoJSONFeature) => string | number | null | undefined',
				description:
					"What tells features apart across updates, so that a marker moves with its feature instead of being built anew. Unset, the feature's id, which the data gives or promoteId on the source names."
			},
			{
				name: 'filter',
				type: 'FilterSpecification',
				description:
					'Only the features this expression accepts get a marker, as with a layer filter.'
			},
			{
				name: 'limit',
				type: 'number',
				default: '500',
				description:
					'The most markers at a time. With more features in view, those closest to the centre of the map get one.'
			},
			{
				name: 'anchor',
				type: 'PositionAnchor',
				default: "'center'",
				description: 'Which part of each marker sits on its point.'
			},
			{
				name: 'offset',
				type: 'PointLike',
				description: 'Pixel offset of each marker from its anchor.'
			},
			{ name: 'class', type: 'string', description: 'Classes on every marker element.' },
			{
				name: 'label',
				type: '(feature: GeoJSONFeature) => string | undefined',
				description: 'The accessible name of the marker of a feature or a cluster.'
			},
			{
				name: 'tabindex',
				type: 'number',
				description:
					'Makes every marker focusable. Enter and Space pressed on one then call onclick, as a click does.'
			},
			{
				name: 'onclick',
				type: '(event: FeatureMarkerEvent) => void',
				description:
					'A marker was clicked, or activated with Enter or Space: { feature, cluster }, where cluster is what the cluster snippet gets, or null for a feature.'
			}
		],
		notes: [
			'Nested in a GeoJSONSource, it reads the features of the tiles MapLibre has loaded with querySourceFeatures, whenever a tile loads and as the map moves, at most once a frame, and gives a marker to each point within 50 pixels of the view. A feature that is not a point gets none.',
			'A marker that stays in view is moved, not built anew, which needs a key: the feature id, promoteId on the source, or the key prop. A feature with none gets no marker, and the first is reported through onerror. A cluster is told by its cluster_id, which changes with the zoom.',
			'MapLibre loads no tile of a source that no shown layer draws, and querySourceFeatures then finds nothing, so the component adds a circle layer whose filter takes no feature, maplibrex-feature-markers-<n>. Your own layers on the source are not needed.',
			'While the source has tiles loading, including while a new style loads, the markers stay as they are; they follow once the tiles have loaded. Through a style swap they are the same elements.',
			'limit keeps the DOM small when many points are in view: past it, the points closest to the centre of the map get a marker and the rest none. A circle or symbol layer draws any number. The Many markers guide says when to use which, with measured numbers.',
			'expand asks the source for getClusterExpansionZoom and eases the camera there, as the cluster recipe of the GeoJSON data guide does; with reduced motion MapLibre jumps. A failure goes to onerror and the promise resolves.',
			"A marker gets what a Marker gets from label, tabindex and onclick: its accessible name on the marker element, a tab stop, and Enter and Space calling onclick. A marker's position is the point as the tile holds it, rounded to the tile grid, well under a pixel at the zoom the tile is drawn at."
		],
		guides: ['many-markers', 'geojson-data'],
		demo: 'feature-markers'
	},

	// Style state ----------------------------------------------------------
	{
		slug: 'terrain',
		name: 'Terrain',
		category: 'style',
		summary: 'Turns a raster-dem source into 3D terrain.',
		usage: `<RasterDEMSource id="dem" url={terrainTileJson} encoding="terrarium">
  <Terrain exaggeration={1.5} />
</RasterDEMSource>`,
		props: [
			{
				name: 'source',
				type: 'string',
				description: 'A raster-dem source id. Defaults to the enclosing source component.'
			},
			{
				name: 'exaggeration',
				type: 'number',
				default: '1',
				description:
					'Vertical exaggeration. A change is one setTerrain call, with the terrain kept.'
			}
		],
		notes: [
			'Unmounting restores whatever the style shown at that moment declared, also after a style swap, so mounting this inside an {#if} is a safe on/off switch.',
			'Waits for its source: terrain is set once the raster-dem source is in the style, also when the source mounts later or is recreated.',
			'Terrain needs pitch to be visible. A flat top-down map looks identical with it on or off.',
			'Let the TileJSON declare the encoding when it can. Decoding terrain-rgb data as terrarium does not fail — it produces plausible-looking nonsense.',
			'Terrain also needs a basemap with detail at your zoom. Draped over a world-countries style it renders as a flat coloured field, which reads as broken terrain.'
		],
		examples: ['3D Terrain', 'Add 3D terrain from quantized-mesh tiles', 'Sky, Fog, Terrain'],
		demo: 'terrain'
	},
	{
		slug: 'sky',
		name: 'Sky',
		category: 'style',
		summary: 'Paints the sky and fog above the horizon.',
		usage: `<Sky
  sky-color="#001133"
  horizon-color="#8899aa"
  fog-color="#ffffff"
  fog-ground-blend={0.5}
/>`,
		props: [
			{
				name: 'sky-color',
				type: 'ColorSpecification',
				description: 'Colour at the top of the sky.'
			},
			{ name: 'horizon-color', type: 'ColorSpecification', description: 'Colour at the horizon.' },
			{ name: 'fog-color', type: 'ColorSpecification', description: 'Colour of the ground fog.' },
			{
				name: 'fog-ground-blend',
				type: 'number',
				description: 'Where the fog starts, from the camera.'
			},
			{ name: 'horizon-fog-blend', type: 'number', description: 'Blend between horizon and fog.' },
			{ name: 'sky-horizon-blend', type: 'number', description: 'Blend between sky and horizon.' },
			{
				name: 'atmosphere-blend',
				type: 'number',
				description: 'Atmosphere strength on the globe projection.'
			},
			TRANSITION_PROP
		],
		notes: [
			'Unmounting restores what the style shown at that moment declared, also after a style swap.',
			'Waits for a style that can take it: mounted while a new style loads, or after one failed, it is applied once a style has loaded, and again after every style swap.',
			'Like terrain, the sky is only visible with pitch. Straight down, there is no horizon to paint.'
		],
		examples: ['Sky, Fog, Terrain', 'Display a globe with an atmosphere'],
		demo: 'terrain'
	},
	{
		slug: 'light',
		name: 'Light',
		category: 'style',
		summary: 'Sets the light that shades extrusions and hillshade.',
		usage: `<Light anchor="map" position={[1.5, 90, 80]} color="#ffffff" intensity={0.4} />`,
		props: [
			{
				name: 'anchor',
				type: "'map' | 'viewport'",
				default: "'viewport'",
				description: 'Whether the light rotates with the map or stays put on screen.'
			},
			{
				name: 'position',
				type: '[radial, azimuthal, polar]',
				description: 'Light position in spherical coordinates.'
			},
			{
				name: 'color',
				type: 'ColorSpecification',
				default: "'#ffffff'",
				description: 'Light colour.'
			},
			{ name: 'intensity', type: 'number', default: '0.5', description: 'Light strength, 0 to 1.' },
			TRANSITION_PROP
		],
		notes: [
			'Unmounting restores what the style shown at that moment declared, also after a style swap.',
			'Waits for a style that can take it: mounted while a new style loads, or after one failed, it is applied once a style has loaded, and again after every style swap.',
			'Only visible on layers that respond to light: fill-extrusion and hillshade. On anything else it is set and has no effect.',
			"anchor decides what the light is fixed to. 'map' keeps it over the same ground as you rotate; 'viewport' keeps it over the same corner of the screen.",
			'position is [radial, azimuthal, polar]: distance, the angle around, and the angle down from straight overhead.'
		],
		examples: ['Display buildings in 3D'],
		demo: 'style-light'
	},
	{
		slug: 'projection',
		name: 'Projection',
		category: 'style',
		summary: 'Switches the map between the mercator plane and a globe.',
		usage: `<Projection type="globe" />`,
		props: [
			{
				name: 'type',
				type: "'mercator' | 'globe' | expression",
				description: 'The projection. An expression can interpolate by zoom.'
			}
		],
		notes: [
			'Unmounting restores what the style shown at that moment declared, also after a style swap. A style that declares no projection reports none, and that absence is what comes back.',
			'Waits for a style that can take it: mounted while a new style loads, or after one failed, it is applied once a style has loaded, and again after every style swap.',
			'For a visitor-facing toggle, GlobeControl does the same thing as a button.'
		],
		examples: ['Display a globe with a vector map', 'Zoom and planet size relation on globe'],
		demo: 'projection'
	},
	{
		slug: 'image',
		name: 'Image',
		category: 'style',
		summary: 'Registers an icon that symbol layers reference through icon-image.',
		usage: `<!-- From a URL -->
<Image id="cat" url="/cat.png" />

<!-- From pixels you already have -->
<Image id="pulse" image={generatedImageData} pixelRatio={2} sdf />

<!-- Stretchable, for label backgrounds -->
<Image id="popup-bg" url="/popup.png" stretchX={[[25, 55]]} content={[25, 25, 115, 100]} />`,
		props: [
			{ name: 'id', type: 'string', required: true, description: 'The name icon-image refers to.' },
			{
				name: 'url',
				type: 'string',
				description: 'Loaded with map.loadImage. Give this or image, not both.'
			},
			{
				name: 'image',
				type: 'StyleImageSource',
				description: 'An already-decoded image: canvas output, generated pixels, an SVG blob.'
			},
			{
				name: 'pixelRatio',
				type: 'number',
				default: '1',
				description: 'Device pixels per image pixel.'
			},
			{
				name: 'sdf',
				type: 'boolean',
				default: 'false',
				description: 'Treats it as a signed distance field, so icon-color applies.'
			},
			{
				name: 'stretchX',
				type: '[number, number][]',
				description: 'Horizontal regions that may stretch.'
			},
			{
				name: 'stretchY',
				type: '[number, number][]',
				description: 'Vertical regions that may stretch.'
			},
			{
				name: 'content',
				type: '[number, number, number, number]',
				description: 'The box that text is placed inside.'
			},
			{
				name: 'textFitWidth, textFitHeight',
				type: 'TextFit',
				description:
					"With icon-text-fit, how the image scales across or down to fit its text: 'stretchOrShrink', the same as unset; 'stretchOnly'; or 'proportional', which scales the other way too, to keep the proportions of content."
			},
			{
				name: 'onerror',
				type: '(error) => void',
				description: 'Called when url fails, instead of failing silently.'
			}
		],
		notes: [
			'Re-registers itself after a style swap, since a swap drops registered images along with everything else.',
			'pixelRatio, sdf, stretchX, stretchY, content, textFitWidth and textFitHeight are compared by value. MapLibre has no setter for them, so a change registers the image anew, which loads a url again.',
			'Updates rather than re-adds when the id is already taken: addImage throws on a duplicate.'
		],
		examples: [
			'Add an icon to the map',
			'Add a generated icon to the map',
			'Add a stretchable image to the map'
		],
		demo: 'image'
	},
	{
		slug: 'global-state',
		name: 'GlobalState',
		category: 'style',
		summary: 'Turns every prop into a global state property readable from style expressions.',
		usage: `<GlobalState labelSize={14} showBuildings={true} />

<!-- read it in any expression -->
<SymbolLayer id="labels" layout={{ 'text-size': ['global-state', 'labelSize'] }} />`,
		props: [
			{
				name: '<any>',
				type: 'unknown',
				description: 'Each prop becomes one property, reachable as ["global-state", "<name>"].'
			}
		],
		notes: [
			'Values are pushed by diff, so changing one property does not touch the others.',
			'Unmounting, or dropping a prop, puts back the value the style shown at that moment holds, also after a style swap.',
			'Waits for a style that can take it: mounted while a new style loads, or after one failed, it is applied once a style has loaded, and again after every style swap.',
			"Its values are set before a layer component that reads them is first drawn. The style's own layers are drawn before the map has loaded, with the defaults the style declares; to start them from other values, pass those as options.globalState on MapLibre, which maplibre-gl takes from 6.14 for every style. Letting go of a property then goes back to that value.",
			'A style may declare a state block giving each name a default, so expressions resolve before any value is pushed. It is optional — the expression works without it, you just start from undefined.',
			'This is what saves threading one value through every layer that needs it: set it once, and every expression mentioning the name sees it.'
		],
		examples: ['Filter layer symbols using global state'],
		demo: 'style-global-state'
	},

	// Data -----------------------------------------------------------------
	{
		slug: 'feature-events',
		name: 'FeatureEvents',
		category: 'data',
		summary:
			'Hands a click or a pointer move the rendered features under the pointer, and an empty list when nothing is hit.',
		usage: `<script lang="ts">
  import { FeatureEvents, FeatureState, FillLayer, GeoJSONSource, MapLibre } from 'maplibrex-svelte';

  let selectedId = $state<string | number | null>(null);
</script>

<MapLibre mapStyle={style}>
  <GeoJSONSource id="parcels" data={parcels}>
    {#if selectedId !== null}
      <FeatureState id={selectedId} state={{ selected: true }} />
    {/if}
    <FillLayer id="parcels-fill" paint={{ 'fill-color': '#0d9488' }} />
  </GeoJSONSource>

  <!-- A click on empty map clears the selection: features is then empty -->
  <FeatureEvents
    layers={['parcels-fill']}
    onclick={({ features }) => (selectedId = features[0]?.id ?? null)}
  />
</MapLibre>`,
		props: [
			{
				name: 'layers',
				type: 'string[]',
				description:
					'The layers whose features the handlers receive and query returns. Defaults to the enclosing layer component when nested in one, and to every layer in the style otherwise. A layer that is not in the style at the moment is left out, without an error.'
			},
			{
				name: 'onclick',
				type: '(event: FeatureEvent) => void',
				description:
					'Every click on the map, a tap included. event.features holds the rendered features under the point, top-most first, and is empty when nothing is hit; event.event is the MapMouseEvent MapLibre fired.'
			},
			{
				name: 'onmousemove',
				type: '(event: FeatureEvent) => void',
				description:
					'Every move of a mouse or a pen over the map, with the features under the pointer. Not called for the mouse events a browser emulates after a tap.'
			}
		],
		methods: [
			{
				name: 'query',
				signature: 'query(box: [PointLike, PointLike]): MapGeoJSONFeature[]',
				description:
					'The rendered features inside a box of two screen points, in pixels from the top left corner of the map, in either order, such as the point of the mouse events that start and end a drag. Of the same layers as the handlers, top-most first, and an empty list when nothing is hit or the map does not exist yet. A feature drawn across tiles is found once in each.'
			}
		],
		notes: [
			'Renderless. Put it anywhere inside MapLibre; nested inside a layer component, it reads that layer.',
			'However many FeatureEvents components, and layers using the hover props, there are, the map is queried once per pointer event, for all the layers they read together, and only for the events one of them takes. Layer events such as onclick on a layer component query once per layer, as MapLibre does.',
			"MapLibre's event is passed as it fired, not extended with the features: the map's other listeners receive the same object.",
			'onmousemove is called on every move, also when the features are the same as before.',
			'The handlers receive the features under a point. For the features inside a box, call query on the component from bind:this; it needs no handler, and without one the component makes no query on pointer events. The Selecting features guide builds a box selection on it, with no call to MapLibre.'
		],
		examples: ['Get features under the mouse pointer', 'Display a popup on click'],
		demo: 'hover'
	},
	{
		slug: 'feature-state',
		name: 'FeatureState',
		category: 'data',
		summary:
			'Makes selection and other feature state declarative: mount it while a feature is active.',
		usage: `<GeoJSONSource id="counties" data={counties}>
  {#if selectedId !== null}
    <FeatureState id={selectedId} state={{ selected: true }} />
  {/if}

  <FillLayer
    id="counties-fill"
    paint={{
      'fill-color': ['case', ['boolean', ['feature-state', 'selected'], false], '#f59e0b', '#0d9488'],
      'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 1, 0.4]
    }}
    manageHoverState
  />
</GeoJSONSource>

<FeatureEvents
  layers={['counties-fill']}
  onclick={({ features }) => (selectedId = features[0]?.id ?? null)}
/>`,
		props: [
			{
				name: 'id',
				type: 'string | number',
				required: true,
				description: 'The feature id. Vector features need promoteId if their id is a property.'
			},
			{
				name: 'source',
				type: 'string',
				description: 'Defaults to the id of the enclosing source component.'
			},
			{
				name: 'sourceLayer',
				type: 'string',
				description: 'Required for multi-layer vector sources.'
			},
			{
				name: 'state',
				type: 'Record<string, unknown>',
				required: true,
				description: 'Read from expressions through ["feature-state", key].'
			}
		],
		notes: [
			'Unmounting removes the keys it set, so there is never a setFeatureState left without its matching removeFeatureState.',
			'Waits for its source, and sets the state again whenever the source is added anew: after a style swap, a recreate, or a later mount.',
			'Only its own keys are removed, on unmount and when a key leaves state, so a hover and a selection on the same feature can be two components, or a selection here and the hover state a layer keeps with manageHoverState.',
			'For hover alone, manageHoverState on the layer needs no component and no handlers.',
			'Features need ids. GeoJSON features can carry an id directly, or map a property with promoteId on the source.'
		],
		examples: ['Create a hover effect', 'Get features under the mouse pointer'],
		demo: 'hover'
	},
	{
		slug: 'protocol',
		name: 'Protocol',
		category: 'data',
		summary:
			'Registers a custom URL scheme, such as PMTiles or a transform over an existing endpoint.',
		usage: `<script lang="ts">
  import { Protocol } from 'maplibrex-svelte';
  import { PMTiles, Protocol as PMTilesProtocol } from 'pmtiles';

  const pmtiles = new PMTilesProtocol();
</script>

<!-- Above the map on purpose: the scheme must exist before the map asks for it -->
<Protocol name="pmtiles" handler={pmtiles.tile} />

<MapLibre mapStyle={style}>
  <VectorSource id="tiles" url="pmtiles://https://example.com/tiles.pmtiles" />
</MapLibre>`,
		props: [
			{
				name: 'name',
				type: 'string',
				required: true,
				description: 'The scheme to claim, without ://. For example, pmtiles.'
			},
			{
				name: 'handler',
				type: 'AddProtocolAction',
				required: true,
				description:
					'Receives the request parameters and returns the data. Instances that claim one name with the same handler share it.'
			}
		],
		notes: [
			'MapLibre keeps protocols in a global registry, not on the map, so this component needs no map context — and placement matters. Put it above MapLibre: sibling effects run in document order.',
			'Whatever the handler returns becomes the data. It does not have to come from a network: reading a local file, unpacking an archive, or generating the geometry outright are all the same shape.',
			"Instances that claim the same name share the scheme, which stays registered until the last of them unmounts. Given another handler for a name already registered, an instance waits: the handler registered first keeps serving, the other is reported once (to the map's onerror inside MapLibre, to console.warn above it), and takes over once no instance holds the first one. MapLibre keeps one handler per scheme, so an addProtocol call made by hand is not tracked: the last registration wins.",
			'For PMTiles, <PMTilesProtocol> from maplibrex-svelte/pmtiles shares one protocol between every map and instance, and keeps the scheme until the last one unmounts.'
		],
		examples: ['PMTiles source and protocol', 'Use addProtocol to Transform Feature Properties'],
		demo: 'data-protocol'
	},

	{
		slug: 'pmtiles-protocol',
		name: 'PMTilesProtocol',
		category: 'integrations',
		entry: { path: 'maplibrex-svelte/pmtiles', install: 'npm install pmtiles' },
		summary:
			'Reads PMTiles archives: registers the pmtiles:// scheme of the pmtiles package once for every map on the page.',
		usage: `<script lang="ts">
  import { LineLayer, MapLibre, VectorSource } from 'maplibrex-svelte';
  import { PMTilesProtocol } from 'maplibrex-svelte/pmtiles';
</script>

<PMTilesProtocol />

<MapLibre mapStyle={style}>
  <VectorSource id="city" url="pmtiles://https://example.com/city.pmtiles">
    <LineLayer id="roads" sourceLayer="roads" />
  </VectorSource>
</MapLibre>`,
		props: [
			{
				name: 'archives',
				type: 'PMTiles[]',
				default: '[]',
				description:
					'Archives read through a source of their own instead of a URL fetched by range, such as a file the user picked: new PMTiles(new FileSource(file)). A source reads each as pmtiles://<key>, the key its source gives: the file name for a FileSource, the URL for a FetchSource. Added on mount and when the list changes; an archive with the same key is replaced.'
			},
			{
				name: 'children',
				type: 'Snippet',
				description: 'Rendered as is. A source reading pmtiles:// need not be nested here.'
			}
		],
		notes: [
			'Every instance shares one Protocol from pmtiles, for every map on the page: the first to mount registers the scheme, the last to unmount removes it and drops the protocol with the archives added to it. Mount it again and it starts afresh.',
			'It can sit above, around or after <MapLibre>, or inside it next to the sources, and it registers in time for a source mounted in the same update. For a style that names pmtiles:// sources itself, keep it outside <MapLibre>: above, around or after it.',
			'The scheme is always pmtiles: the pmtiles handler reads pmtiles:// URLs itself. A <Protocol name="pmtiles"> with another handler is reported, and whichever of the two mounted first keeps the scheme until it unmounts. Do not register one by hand with addProtocol: MapLibre keeps the last one registered, and the last <PMTilesProtocol> to go removes it.',
			'The protocol reads the header of an archive, not its metadata, so give the source its attribution: OpenStreetMap data needs one.',
			'On the server it renders what is nested in it and creates no protocol.',
			'The demo reads an extract of Florence that the PMTiles project serves from pmtiles.io for its own examples, so it depends on that host.'
		],
		examples: ['PMTiles source and protocol'],
		guides: ['integrations'],
		demo: 'pmtiles'
	},

	{
		slug: 'contour-protocol',
		name: 'ContourProtocol',
		category: 'integrations',
		entry: { path: 'maplibrex-svelte/contour', install: 'npm install maplibre-contour' },
		summary:
			'Draws contour lines in the browser from DEM tiles: sets up a DEM source of the maplibre-contour package and hands its children the contour tile URL, and a DEM tile URL for hillshade or terrain that shares its cache.',
		usage: `<script lang="ts">
  import {
    HillshadeLayer, LineLayer, MapLibre, RasterDEMSource, VectorSource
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
</MapLibre>`,
		props: [
			{
				name: 'url',
				type: 'string',
				required: true,
				description:
					'The DEM tiles, a URL with {z}, {x} and {y} placeholders. A relative URL is resolved against the page. Changing it, or any other DEM option from encoding to timeoutMs, makes a new DEM source with new URLs.'
			},
			{
				name: 'encoding',
				type: "'terrarium' | 'mapbox'",
				default: "'terrarium'",
				description: 'How the tiles store elevation. Give the raster-dem source the same one.'
			},
			{
				name: 'maxzoom',
				type: 'number',
				required: true,
				description: 'The highest zoom the DEM tiles exist at. Contours above it are drawn from it.'
			},
			{
				name: 'minzoom',
				type: 'number',
				default: '0',
				description: 'The lowest zoom sparse falls back to. maplibre-contour 0.2.0 or later.'
			},
			{
				name: 'sparse',
				type: 'boolean',
				default: 'false',
				description:
					'For a tileset that leaves out higher zooms where it has no data: a contour tile whose DEM tile is answered with a 404 is drawn from the closest lower zoom that has it. maplibre-contour 0.2.0 or later; 0.1.1 ignores it.'
			},
			{
				name: 'worker',
				type: 'boolean',
				default: 'true',
				description:
					"Fetches, decodes and draws in maplibre-contour's web worker, which keeps the page responsive. The worker starts from a blob: URL; under a Content-Security-Policy without worker-src blob:, set it to false to do the work on the page."
			},
			{
				name: 'cacheSize',
				type: 'number',
				default: '100',
				description: 'How many DEM and contour tiles the DEM source keeps.'
			},
			{
				name: 'timeoutMs',
				type: 'number',
				default: '10000',
				description: 'How long a DEM tile request may take before it fails.'
			},
			{
				name: 'thresholds',
				type: '{ [zoom: number]: number | number[] }',
				required: true,
				description:
					"From a zoom to the distances between lines at that zoom and above, [minor, major] or more, in the unit of multiplier. A line's level is the highest index whose distance its elevation is a multiple of: 0 for minor lines, 1 for major ones."
			},
			{
				name: 'multiplier',
				type: 'number',
				default: '1',
				description: 'Scales metres to another unit, such as 3.28084 for feet.'
			},
			{
				name: 'overzoom',
				type: 'number',
				default: '0',
				description:
					'Draws a contour tile from the DEM tile this many zooms lower, which needs fewer neighbouring tiles; 1 suits 512-pixel DEM tiles.'
			},
			{
				name: 'elevationKey',
				type: 'string',
				default: "'ele'",
				description: "The property that holds a line's elevation."
			},
			{
				name: 'levelKey',
				type: 'string',
				default: "'level'",
				description: "The property that holds a line's level."
			},
			{
				name: 'contourLayer',
				type: 'string',
				default: "'contours'",
				description: 'The layer of the contour tiles: the sourceLayer of the layers that draw them.'
			},
			{
				name: 'extent',
				type: 'number',
				default: '4096',
				description: 'The grid of the contour tiles.'
			},
			{
				name: 'buffer',
				type: 'number',
				default: '1',
				description: 'How far, in pixels, lines reach into the neighbouring tile.'
			},
			{
				name: 'subsampleBelow',
				type: 'number',
				description:
					'Above the DEM maxzoom, subsamples the DEM up to at least this size, for smoother lines.'
			},
			{
				name: 'children',
				type: 'Snippet<[{ demUrl: string; contourUrl: string }]>',
				required: true,
				description:
					'The sources that read the tiles, each given its tile URL: demUrl for a raster-dem source, for hillshade or terrain, and contourUrl for a vector source. Rendered once the DEM source exists, so never on the server.'
			}
		],
		notes: [
			'The contour options travel in contourUrl, so changing one gives a new URL, which the vector source fetches anew, while the DEM source keeps its cached tiles. Instances with the same DEM options share one DEM source, on every map: the first registers its two schemes, the last to unmount removes them.',
			'A raster-dem source on demUrl reads the DEM tiles through that cache, so hillshade, terrain and contours fetch each tile once. Give it the encoding, maxzoom and tileSize of the tiles: the URL does not carry them.',
			"With worker, the DEM source lives in maplibre-contour's worker, which keeps every DEM source it was given for the life of the page, with its tiles: it is kept and used again when mounted later with the same options. Without, the last unmount drops it, and a later mount starts afresh.",
			'Its children render once the DEM source exists, an update after it mounts, and never on the server: nest it inside MapLibre, which renders its children in the browser only anyway.',
			'Requires maplibre-contour 0.1.1 or later: before it, a contour tile asked for again on the page came back from the cache empty, because MapLibre had moved its buffer to its own worker the first time.',
			'The demo reads the public terrain tiles of Mapterhorn, as the terrain demos do, so it depends on that host.'
		],
		examples: ['Add Contour Lines'],
		guides: ['integrations', 'content-security-policy'],
		demo: 'contour'
	},

	{
		slug: 'deck-overlay',
		name: 'DeckOverlay',
		category: 'integrations',
		entry: {
			path: 'maplibrex-svelte/deckgl',
			install: 'npm install @deck.gl/core @deck.gl/maplibre @deck.gl/layers'
		},
		summary:
			"Draws deck.gl layers with the map: adds the MapLibreOverlay of @deck.gl/maplibre as a control, over the map on a canvas of its own or, interleaved, between the style's layers, and hands it every change of its props.",
		usage: `<script lang="ts">
  import { ScatterplotLayer } from '@deck.gl/layers';
  import { CircleLayer, GeoJSONSource, MapLibre } from 'maplibrex-svelte';
  import { DeckOverlay } from 'maplibrex-svelte/deckgl';

  let picked = $state<string>();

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
  <DeckOverlay {layers} interleaved onClick={(info) => (picked = info.object?.name)} />
</MapLibre>`,
		props: [
			{
				name: 'layers',
				type: 'LayersList',
				default: '[]',
				description:
					"deck.gl's layers. A new list, or one changed in place, is handed to the same overlay: deck matches layers by id and keeps the state and buffers of each, so make new layer objects for new props rather than changing one. Interleaved, a layer's beforeId names the layer of the map it is drawn below: a layer of the style, or one a layer component adds."
			},
			{
				name: 'interleaved',
				type: 'boolean',
				default: 'false',
				description:
					"Draws in MapLibre's own WebGL2 context, as layers of the style, where beforeId places them. Otherwise deck.gl draws on a canvas of its own over the whole map. deck.gl fixes it when the overlay is created, so changing it replaces the overlay with a new one."
			},
			{
				name: 'onClick, onHover',
				type: '(info: PickingInfo, event) => void',
				description:
					"deck.gl's pointer events, named as deck.gl names them, with the object under the pointer in info.object, or null. They need pickable layers. MapLibre's own events fire for the same pointer."
			},
			{
				name: 'getTooltip',
				type: '(info: PickingInfo) => TooltipContent',
				description:
					"deck.gl's tooltip: a string, or an object with text or html, className and style, shown at the pointer while it is over a pickable object, and null for none."
			},
			{
				name: 'pickingRadius',
				type: 'number',
				default: '0',
				description:
					'How far from the pointer, in pixels, an object is picked for onHover and onClick.'
			},
			{
				name: '<option>',
				type: 'MapLibreOverlayProps',
				description:
					"Every other prop deck.gl's MapLibreOverlay takes: the props of Deck but the ones the map sets (width, height, viewState, controller and the canvas), such as layerFilter, effects, parameters, onLoad or onError. A prop that changes is handed to the same overlay, and one unset goes back to deck.gl's default."
			},
			{
				name: 'overlay',
				type: 'MapLibreOverlay | null',
				description:
					"Read-only binding to deck.gl's MapLibreOverlay, for pickObject, pickObjects and pickMultipleObjects once deck has loaded (onLoad). null until the map has loaded, and once the component unmounts; a change of interleaved makes a new one."
			}
		],
		bindings: ['overlay'],
		notes: [
			'The overlay goes in once the map has loaded, after the layers of the library, and comes out when the component unmounts. Where it sits among the components inside <MapLibre> makes no difference.',
			'Interleaved, a deck layer with a beforeId is drawn directly below that layer, and the deck layers without one above every layer of the map, layer components that mount later included. A beforeId that names a layer not in the style is reported once, and the deck layer is drawn on top until that layer is added, as a layer component would be.',
			'Both modes draw through a style swap, diffed or rebuilt: the library puts its layers back, and the deck layers go back below the ones they name. Overlaid, deck.gl draws on its own canvas and the style is not involved.',
			"deck.gl's layer types do not declare beforeId, which @deck.gl/maplibre reads, so TypeScript refuses it in the props of a layer. Name it in the layer's second type parameter, for extra props: new ScatterplotLayer<Station, { beforeId?: string }>({ ... }).",
			'deck.gl allows one interleaved overlay per map; a second one is reported and not added. Overlaid ones can be several.',
			'Layer objects made once, outside any reactive state, are fine: when the overlay is replaced, or the component mounted again, a layer an earlier deck used is copied, since deck.gl does not take one twice. info.layer is then the copy, so compare layers by id.',
			"deck.gl is imported statically from this entry, which the app imports only where it uses it. To keep it out of the app's first download, import the entry and the layers with import() in the component that shows the map.",
			'Requires @deck.gl/core and @deck.gl/maplibre 9.4.2 or a later 9.x: before 9.4.2, an interleaved overlay added while tiles load does not put its layers in the style until the style changes. Install every deck.gl package at one version: @deck.gl/layers 9.4.2 does not compile its shaders on @deck.gl/core 9.4.0.',
			'On the server it renders nothing and creates no overlay.',
			'The demo draws points generated on the page, and arcs between the cities of the other demos, over the world map served with the site.'
		],
		guides: ['integrations'],
		demo: 'deck-overlay'
	},

	{
		slug: 'terra-draw',
		name: 'TerraDraw',
		category: 'integrations',
		entry: {
			path: 'maplibrex-svelte/terra-draw',
			install: 'npm install terra-draw terra-draw-maplibre-gl-adapter'
		},
		summary:
			"Drawing and editing on the map with Terra Draw and its MapLibre adapter: the modes the app makes, a bound mode and bound features, Terra Draw's events, and drawings that stay through a style swap.",
		usage: `<script lang="ts">
  import { MapLibre } from 'maplibrex-svelte';
  import { TerraDraw } from 'maplibrex-svelte/terra-draw';
  import {
    TerraDrawPolygonMode,
    TerraDrawSelectMode,
    type GeoJSONStoreFeatures
  } from 'terra-draw';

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
<p>{features.length} drawings</p>`,
		props: [
			{
				name: 'modes',
				type: 'TerraDrawBaseDrawMode[]',
				required: true,
				description:
					"Terra Draw's modes, made by the app, such as new TerraDrawPolygonMode(), so its bundle holds only the modes it uses. Terra Draw takes a mode instance once: a new list of instances makes a new Terra Draw, with the drawings and the mode carried over, and a mode an earlier Terra Draw took is reported."
			},
			{
				name: 'mode',
				type: 'string',
				default: "'static'",
				description:
					"The mode Terra Draw is in, by its name, such as 'polygon' or 'select'. Bound, it follows the changes Terra Draw makes itself, as selecting a feature does. In 'static', the mode Terra Draw starts in, nothing is drawn. A name not among the modes is reported, and the mode does not change."
			},
			{
				name: 'features',
				type: 'GeoJSONStoreFeatures[]',
				description:
					"The drawings: the features in Terra Draw's store, without the points a mode shows while drawing or editing and without a drawing in progress. Bound, it holds a new array after every change. A new value, or one changed in place, replaces the drawings by id: one whose id is gone is removed, one that changed is replaced, one without an id or with a new id is added and gets an id. A feature needs a mode property naming one of the modes; one Terra Draw refuses is reported and left out."
			},
			{
				name: 'renderBelowLayerId',
				type: 'string',
				description:
					"Draws Terra Draw's layers directly below this layer. Without it, the place of <TerraDraw> among the layer components in the markup decides, as for a layer component. Changing it moves them; one not in the style is reported once, and they are drawn on top until that layer is added."
			},
			{
				name: 'adapterOptions',
				type: 'object',
				description:
					"The options of Terra Draw's MapLibre adapter: prefixId, which names its layers and sources, coordinatePrecision, the minPixelDragDistance options and ignoreMismatchedPointerEvents. Read when Terra Draw is created."
			},
			{
				name: 'options',
				type: 'object',
				description:
					'The other options of the TerraDraw constructor, such as idStrategy, tracked and undoRedo. Read when Terra Draw is created.'
			},
			{
				name: 'onchange',
				type: '(ids, type, context) => void',
				description:
					"Terra Draw's change event: features created, updated or deleted, by drawing or by a new value of features (with origin 'api' in the context), and 'styling'."
			},
			{
				name: 'onfinish',
				type: '(id, context) => void',
				description: "Terra Draw's finish event: a feature drawn, or edited, to the end."
			},
			{
				name: 'onselect, ondeselect',
				type: '(id) => void',
				description: "Terra Draw's select and deselect events, in a select mode."
			},
			{
				name: 'draw',
				type: 'TerraDraw | null',
				description:
					'Read-only binding to the TerraDraw instance, for the rest of its API, such as undo, getFeaturesAtLngLat or updateModeOptions. null until the map has loaded, and once the component unmounts; new modes make a new one.'
			}
		],
		bindings: ['mode', 'features', 'draw'],
		notes: [
			"Terra Draw starts once the map has loaded. Its five layers are placed as one through the library's layer order: above the layer components before <TerraDraw> in the markup and below the ones after it, or directly below renderBelowLayerId.",
			"A style swap, diffed or rebuilt, drops Terra Draw's sources and layers from the style. The component puts them back where they were and draws every feature again, without stopping Terra Draw: the drawings, the selection, the mode and a drawing in progress stay, no change or ready event fires, and a change made while the new style loads is drawn once it has loaded.",
			'features is kept in step both ways. What Terra Draw changes is written to it after each change; a value the app writes goes into the store and is then written back as the store holds it, with ids, without what was refused. The default ids are UUIDs: features with ids of another kind need options.idStrategy. Terra Draw also refuses coordinates more precise than coordinatePrecision, 9 decimals by default.',
			'Make the modes where <TerraDraw> is rendered, as in the example, so they are new each time it mounts. Mounting it again with modes it already took is reported, and nothing is drawn.',
			'adapterOptions and options are read when Terra Draw is created, which happens again only with new modes. Two <TerraDraw> on one map need different prefixId values.',
			"When the component unmounts, Terra Draw is stopped: its layers, sources and canvas listeners go, its store is emptied without a change event, so features keeps the drawings, and the map's double-click zoom, which its drawing modes turn off, is put back as it was.",
			"Terra Draw is imported statically from this entry, which the app imports only where it uses it. To keep it out of the app's first download, import the entry and the modes with import() in the component that shows the map, as the demo does.",
			'Requires terra-draw 1.25.0 or later, whose deselect event names the feature, and terra-draw-maplibre-gl-adapter 1.2.0 or later, the first with prefixId, by which the component finds its layers.',
			'On the server it renders nothing and creates no Terra Draw.',
			'The demo draws over the MapLibre demo tiles and switches to OpenStreetMap and to a blank style; a polygon around Brussels is there from the start.'
		],
		guides: ['integrations'],
		demo: 'terra-draw'
	}
];

export const COMPONENTS_BY_CATEGORY = CATEGORIES.map((category) => ({
	...category,
	components: COMPONENTS.filter((component) => component.category === category.id)
}));

export function findComponent(slug: string): ComponentDoc | undefined {
	return COMPONENTS.find((component) => component.slug === slug);
}

/** Previous and next in sidebar order, so a reader can walk the whole surface. */
export function siblingsOf(slug: string): { previous?: ComponentDoc; next?: ComponentDoc } {
	const ordered = COMPONENTS_BY_CATEGORY.flatMap((category) => category.components);
	const index = ordered.findIndex((component) => component.slug === slug);

	return {
		previous: index > 0 ? ordered[index - 1] : undefined,
		next: index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : undefined
	};
}
