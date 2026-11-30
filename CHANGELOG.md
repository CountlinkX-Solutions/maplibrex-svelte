# Changelog

## 0.5.0

Developed and tested against maplibre-gl 6.20.

### Requirements

- `maplibre-gl` 6.20 or later (was 6.11.1). On earlier releases hostile attribution markup runs script in Firefox: a form named `body` hides the `body` of the document MapLibre parses the HTML into, and the sanitiser writes what the form holds as it was. In Firefox 153 an `onerror` in a `customAttribution` or in a source's `attribution` ran with no click on maplibre-gl 6.11.1 and 6.19.0, and nothing ran on 6.20.0. Chromium is not affected on any of the three; WebKit was not checked (#90).

### Added

- `query(box)` on `<FeatureEvents>`, called on the instance from `bind:this`, returns the rendered features inside a box of two screen points, given in either order, of the same layers its handlers receive, and an empty list when nothing is hit. It needs no handler. The box-select recipe in the Selecting features guide and its demo use it and make no call to MapLibre. The reference lists the functions a component exports, and `PointLike` is exported from `maplibre-gl` (#83).
- `updateGeoJSON(source, data, diff)` sends a diff to a GeoJSON source with `updateData` and, once MapLibre has applied it, applies the same diff to the app's `FeatureCollection` in place, so the map and the collection hold the same features in the same order, and the change survives a recreate or a style swap. The collection is never changed before MapLibre has read it, which would leave a moved feature drawn twice. Features are found as MapLibre finds them, by `promoteId` or by `id`, and an updated feature is replaced with a changed copy. It resolves to `false`, with the collection as it was, when MapLibre refuses the diff, whose reason reaches `onerror`, as does the reason of an `updateData` that rejects; with no source in the style it changes the collection alone. The GeoJSON data guide and its live demo use it. `GeoJSONSourceDiff`, `GeoJSONFeatureDiff` and `GeoJSONFeatureId` are exported from `maplibre-gl` (#84).
- `<PMTilesProtocol>`, from the new entry `maplibrex-svelte/pmtiles`, registers the `pmtiles://` scheme of the `pmtiles` package for every map on the page. All its instances share one `Protocol`, the first to mount registers the scheme, and the last to unmount removes it, so a later mount registers it afresh. Archives read through a source of their own, such as a file the user picked with `FileSource`, go in `archives`. A source reading `pmtiles://` works nested in it or beside it, and a style that names one works with the component above, around or after `<MapLibre>`. On the server it renders what is nested in it and creates no protocol. `pmtiles` 4 is an optional peer dependency, installed only by apps that import the entry: the main entry never imports it, which a spec checks on the sources and on the built package, and CI tests the entry with pmtiles 4.0.0 and the newest 4.x. The reference has a category for integrations, whose pages say which entry to import and what to install, and the page has a live demo that reads an extract of Florence from pmtiles.io. The README has an Integrations section (#38).
- `<ContourProtocol>`, from the new entry `maplibrex-svelte/contour`, draws contour lines in the browser from DEM tiles with `maplibre-contour`. It sets up a maplibre-contour DEM source for `url`, `encoding` and `maxzoom`, registers its schemes, and hands its children two tile URLs: `contourUrl`, for a vector source of lines, built from `thresholds`, `multiplier`, `overzoom`, `elevationKey`, `levelKey`, `contourLayer`, `extent`, `buffer` and `subsampleBelow`, and `demUrl`, for a raster-dem source, such as one for hillshade or terrain, that reads the same tiles through the same cache, so each is fetched once. Changing a contour option gives a new `contourUrl`, which the vector source fetches anew, and keeps the DEM source with its cached tiles; changing a DEM option makes a new one. Instances with the same DEM options share one DEM source on every map, and the last to unmount removes its schemes. The work runs in maplibre-contour's web worker by default, and on the page with `worker={false}`, for a Content-Security-Policy without `worker-src blob:`. `minzoom` and `sparse` need maplibre-contour 0.2.0. A relative DEM URL is resolved against the page, which the worker needs. Its children render in the browser only. `maplibre-contour` 0.1.1 or later, below 1, is an optional peer dependency, installed only by apps that import the entry; CI tests it at 0.1.1 and at the newest release. The reference page has a live demo that reads Mapterhorn's terrain tiles, as the terrain demos do (#40).
- `<DeckOverlay>`, from the new entry `maplibrex-svelte/deckgl`, draws deck.gl layers with the map through the `MapLibreOverlay` of `@deck.gl/maplibre`, added as a control once the map has loaded and removed on unmount. It takes `layers` and every other prop of `MapLibreOverlay` under deck.gl's own names (`onClick`, `onHover`, `getTooltip`, `pickingRadius` and the rest), and hands a change to the same overlay with `setProps`; a prop unset goes back to deck.gl's default. `interleaved`, which deck.gl fixes when the overlay is created, replaces the overlay when it changes. `bind:overlay` holds the overlay, for `pickObject` and `pickObjects`. Overlaid or interleaved, it draws through a style swap, diffed or rebuilt. Interleaved, a deck layer's `beforeId` puts it directly below a layer of the style or one a layer component adds, the deck layers without one stay above every layer, and a `beforeId` not in the style is reported once while the deck layer is drawn on top until that layer is added, as the library places its own layers, rather than refused by MapLibre with an error on every change of the style. Layer objects that an earlier deck used, when the overlay is replaced or the component mounted again, are copied, since deck.gl does not take one twice. A second interleaved overlay on one map, which deck.gl refuses, is reported. On the server it renders nothing. `@deck.gl/core` and `@deck.gl/maplibre` 9.4.2 or a later 9.x are optional peer dependencies, installed only by apps that import the entry; CI tests them at 9.4.2 and at the newest release. 9.4.2 is the first release whose interleaved overlay puts its layers in the style when it is added while tiles load, and deck.gl's packages need one version: `@deck.gl/layers` 9.4.2 does not compile its shaders on `@deck.gl/core` 9.4.0. The reference page has a live demo that switches between the two modes, with points generated on the page (#31).
- `<TerraDraw>`, from the new entry `maplibrex-svelte/terra-draw`, draws and edits features on the map with Terra Draw and its MapLibre adapter, started once the map has loaded. It takes the `modes` the app makes, so the app bundles only those; a bound `mode`, which follows the changes Terra Draw makes itself; a bound `features`, the drawings in Terra Draw's store without guidance points or a drawing in progress, written after every change and taken back when the app writes a new value, feature by feature by id, with what Terra Draw refuses reported through `onerror`, not thrown; `onchange`, `onfinish`, `onselect` and `ondeselect` for Terra Draw's events; and `bind:draw` for the instance. Drawings survive a style swap, diffed or rebuilt: Terra Draw's sources and layers go back where they were and every feature is drawn again, without stopping Terra Draw, so the selection, the mode and a drawing in progress stay too, and a change made while the new style loads is drawn once it has. Its five layers take their place among the layer components by the markup, as a layer component does, or directly below `renderBelowLayerId`, through swaps too. On unmount Terra Draw is stopped, its layers, sources and canvas listeners go, and the map's double-click zoom, which its drawing modes turn off, comes back. Mode instances are taken once: new ones make a new Terra Draw, with the drawings and the mode carried over, and ones an earlier Terra Draw took are reported. On the server it renders nothing. `terra-draw` 1.25.0 or later, whose `deselect` event names the feature, and `terra-draw-maplibre-gl-adapter` 1.2.0 or later, the first with `prefixId`, are optional peer dependencies, installed only by apps that import the entry; CI tests them at those releases and at the newest. The reference page has a live demo with mode buttons and a style switch (#39).
- `<FeatureMarkers>`, nested in a `<GeoJSONSource>`, renders a `marker` snippet as a DOM marker for each point of the source in view, and a `cluster` snippet, with the cluster's `count` and an `expand` that eases to the zoom at which it splits, for each cluster of a clustered source. It reads the source's loaded tiles with `querySourceFeatures` as tiles load and the map moves, at most once a frame, and keys markers by feature id, `promoteId` or a `key` function, so a marker that stays in view is moved, not built anew, and one that leaves is unmounted; a feature without a key is reported once through `onerror`. At most `limit` markers, 500 by default, the closest to the centre of the map. It adds a layer that draws nothing, since MapLibre loads no tile of a source that no shown layer draws, and keeps its markers, the same elements, through a style swap. `filter`, `anchor`, `offset`, `class`, `label`, `tabindex` and `onclick` apply to every marker, with what `<Marker>` does for its name, tab stop and Enter and Space. `MarkerCluster` and `FeatureMarkerEvent` are exported. On the server it renders nothing. The reference page has a live demo with a thousand points (#41).

### Fixed

- A `tiles` or `url` change on a vector, raster or raster-dem source while its tiles load no longer leaves a tile with what the old URL gave. MapLibre (6.11.1 to 6.20) reloads a vector tile that is still loading by parsing again the old answer once it arrives, so the tile kept it until it left the view; with `<ContourProtocol>`, an option changed while contour tiles loaded left those tiles with the old lines. The setter is now called once more when no tile is loading, which requests the tiles in view a second time. A contour spec that waited for the new lines failed now and then for this reason (#97).
- The pointer handling of a map works out which layers to query for clicks, and for pointer moves, once until a listener or a hover layer changes, also when nothing takes that event; it worked it out again on every click or move then (#89).
- Two `<Protocol>` components with the same `name` no longer undo each other: the scheme stays registered until the last of them unmounts. Given a different handler for a name already registered, a component waits, the handler registered first keeps serving, and the other is reported once, to the map's `onerror` inside `<MapLibre>` and with `console.warn` above it; it takes over once no component holds the first. `<PMTilesProtocol>` claims its scheme the same way, so a `<Protocol name="pmtiles">` beside it is reported rather than silently replaced (#92).

### Changed

- Apps on maplibre-gl 6.11 to 6.19 need to update it to 6.20 or later before they update this package (#90).
- With 6.20 as the floor, the library no longer does what it did only for older releases: `absolutePadding` on `<FitBounds>` goes to MapLibre as it is, without the padding worked out for releases before 6.12, and `dragRotate` options in `interactions` are no longer checked for the release, which reported them before 6.15 (#90).

### Deprecated

- `setMapContext`, `setSourceContext` and `setMarkerContext`, and the `epoch` of `SourceContext`, are deprecated and will be removed before 1.0. A map context built by hand has not been enough for sources, layers and the other style components since 0.3.0, the source and marker contexts are set by the components that read them, and the library no longer reads `epoch`. They work as before, editors show them struck through, and the Migrating guide says what to use instead (#86).

### Documentation

- A Many markers guide says when a `<Marker>` per point is enough, when to switch to `<FeatureMarkers>`, and when to draw the points with a circle or symbol layer, with mount and camera times for 100 to 10,000 points measured in headless Chromium on one machine. The measurement is in the repository, `npm run measure:markers`, and is not part of `npm run test`. It found that a `<Marker>` per point mounts more slowly than the count grows (5.5 s for 2,000, seven minutes for 10,000 there), in Svelte's runtime rather than in MapLibre. The `<Marker>` and `<FeatureMarkers>` pages link to it, and a component page now lists the guides about it (#41).
- The README and the layer pages say what maplibre-gl 6.20 adds that needs nothing new from the library: ten more blend modes for `fill-layer-blend`, `line-layer-blend` and `raster-layer-blend`, from `difference` to `saturation`, and a `fill-extrusion-opacity` read from the feature. A release before 6.20 refuses a layer with either and reports it through `onerror`. Specs pin both sides (#85).
- The README, the `<AttributionControl>` page and the Content-Security-Policy guide say what maplibre-gl 6.20 changes in attribution sanitising: it closes a way around the allow list, a form named `body`, through which 6.11.1 and 6.19 write markup unsanitised, and run its script, in a browser where a form can hide the `body` of the document MapLibre parses the HTML into. Firefox 153 is one, which is why 6.20 is now the floor; Chromium is not, and there hostile attributions give the same result on 6.11.1, 6.19.0 and 6.20.0, which a spec pins. WebKit was not checked. What MapLibre needs from a Content-Security-Policy is unchanged in 6.20 (#85, #90).
- Every demo on the site says when its map is loading, says why it could not load, naming the host its style did not come from, and names under the map each host a later request failed on, such as a tile or glyph host, instead of leaving a blank map. A spec drives the frame with failures from protocol handlers, without the network (#82).
- Most demos, and the playground, draw on a world map served with the site, the countries of Natural Earth at 1:110m (public domain, 173 kB), instead of MapLibre's demo style; the demos about styles, vector tiles, terrain, video and PMTiles keep their hosts. OpenStreetMap tiles are read from `tile.openstreetmap.org`, the one address its usage policy allows. The component index and the README list the hosts the site still reads from (#82).
- A new guide, Integrations, lists PMTiles, contour lines, deck.gl and Terra Draw with the import path, install line and versions of each, and what each does on a style swap, on the server and under a Content-Security-Policy. The README's Integrations section links it, and the four reference pages link back.
- The Content-Security-Policy guide says that `<ContourProtocol>` needs `worker-src blob:` for maplibre-contour's worker, or `worker={false}`, that the PMTiles archive's host goes in `connect-src`, and that `<DeckOverlay>` and `<TerraDraw>` have not been tried under a strict policy.
- The Migrating guide, read again against `svelte-maplibre` 2.1.0 and `svelte-maplibre-gl` 2.2.1 and for the first time against `@svelte-maplibre-gl/pmtiles` 2.0.1, `/contour` 2.0.1, `/deckgl` 2.0.2 and `/terradraw` 2.1.0, maps their integrations, `<MarkerLayer>`, `<ZoomRange>`, `applyToClusters`, `hoverStateFilter`, `diffStyleUpdates` and layer event payloads to this library, and says what behaves differently: the worker step, a layer that mounts late, camera bindings written on every frame as `[lng, lat]`, a style diffed by default, and props that follow changes.

## 0.4.0

Clicks and hover with the features under the pointer, fitting the camera to data, the visible bounds, cluster expansion and GeoJSON diffs no longer need the raw map, and a control without a position now goes where MapLibre puts it.

### Requirements

- `maplibre-gl` 6.11.1 or later (was 6.10). 6.10.0 and 6.11.0 sanitise attribution HTML with a block list, which lets markup in an attribution run script; 6.11.1 keeps an allow list.

### Added

- `<FeatureEvents>` hands `onclick` and `onmousemove` the rendered features under the pointer, top-most first, limited to the `layers` it names or to the layer it is nested in, and an empty list when nothing is hit, so a click on empty map can clear a selection without `bind:map`. All of them share one query per pointer event. The `FeatureEvent` type is exported, and so are `MapGeoJSONFeature` and `MapMouseEvent` from `maplibre-gl` (#33).
- `hoverCursor` on `<FillLayer>`, `<LineLayer>`, `<CircleLayer>`, `<SymbolLayer>`, `<FillExtrusionLayer>` and `<Layer>` sets the map's cursor while the pointer is over the layer and puts back what the canvas had after. The top-most layer's cursor wins where two overlap, the one below takes over when it unmounts, and a tap or a touch never leaves a cursor behind. The `LayerHoverProps` type is exported (#37).
- `manageHoverState` on the same layer components keeps a `hover` feature state on the feature under the pointer, with no app code. It sets and removes the `hover` key alone, so a `<FeatureState>` on the same feature stays, it comes back after a style swap or a source recreate, and a fill and its outline on one source can both hover a feature. A feature without an id gets no state, which is reported once through `onerror` (#37).
- `bind:hovered` on the same layer components holds the layer's top-most feature under the pointer, or `null`, and is written only when that feature changes (#37).
- `<FitBounds>` fits the camera to `bounds` when it mounts with them and whenever their corners change, so the map follows data that arrives after it, without `bind:map`. A new array with the same corners does not fit again, and changing `refit` fits again on demand. It takes the options of MapLibre's `fitBounds` as props, `absolutePadding` included, which frames the bounds the same way on maplibre-gl before 6.12. Bound camera props end at the fitted camera. A fit made before the map has loaded goes straight to the bounds, one asked for while the container has no size waits until it has one, and a container shown in the same update is measured first, with no `map.resize()`. The `FitBoundsOptions` type is exported from `maplibre-gl` (#5).
- `bind:visibleBounds` on `<MapLibre>` holds the bounds of what the map shows, `[[west, south], [east, north]]`, for loading the data in view without `bind:map`. It is written once the map has loaded and again each time a move ends somewhere else, not on every frame. The `LngLatBoundsTuple` type is exported (#35).
- `bind:source` on `<GeoJSONSource>`, `<VectorSource>`, `<RasterSource>`, `<RasterDEMSource>`, `<ImageSource>`, `<VideoSource>`, `<CanvasSource>` and `<Source>` holds MapLibre's source instance, typed for each component, for calls such as `getClusterExpansionZoom` without `bind:map` and `map.getSource`. It is `null` until the source is in the style and whenever it is out of it, follows a recreate and a style swap to the new instance, and is written only when the instance changes (#34).
- `minZoom`, `maxZoom`, `minPitch`, `maxPitch`, `maxBounds` and `renderWorldCopies` are props of `<MapLibre>` that follow changes, so the camera limits change without `bind:map`. Each calls MapLibre's setter only when its value changes, `maxBounds` compared by its corners, and bound camera props end where a new limit puts the camera, also on releases where `setMaxBounds` fires no move. Both ends of a range can change in one update, unsetting a limit goes back to what `options` gave the map or to MapLibre's default, a range MapLibre refuses is reported through `onerror`, and a `maxBounds` with longitudes from `-Infinity` to `Infinity` limits the latitude alone (#32).
- `interactions` on `<MapLibre>` takes a handler's options in place of `true`, for the handlers whose MapLibre `enable` takes any: `{ around: 'center' }` for `scrollZoom`, `touchZoomRotate` and `touchPitch`, inertia for `dragPan`, and from maplibre-gl 6.15 `{ around: 'pointer' }` or `{ around: 'center', movement }` for `dragRotate`, which replaces the deprecated `aroundCenter` option. Options are compared by value and apply to a handler that is on, and `true` stands for the options the map was created with, or MapLibre's defaults; before 6.15 `dragRotate` options are reported through `onerror` and the handler turns on with its defaults (#32).
- `aria-label`, `aria-labelledby`, `aria-describedby` and `role` on `<MapLibre>` name and describe the map. They go to MapLibre's canvas, the element that takes keyboard focus and that MapLibre makes a `region` named "Map", not to the container, follow changes, and give back MapLibre's own when unset. The library adds no name of its own; `options.locale` still translates MapLibre's (#29).
- `aria-label`, `role` and `tabindex` on `<Marker>` go to the marker element, the default pin or the `content`, and on a default pin replace MapLibre's own, which come back when unset. With `tabindex`, Enter and Space pressed on the marker call `onclick` and open or close a nested `<Popup>` once, as a click does, without a click on the map. Their values change in place, so a focused marker keeps focus. A marker without `tabindex` stays out of the tab order (#29).
- `customAttributionText` on `<AttributionControl>` shows credits as plain text, beside `customAttribution`, which stays HTML. Markup in it is escaped and shows as the characters it is made of on every maplibre-gl release, so credits taken from data the app does not control cannot add markup to the page (#7).

### Fixed

- A prop dropped from `<Light>` or `<Sky>`, or set to `undefined`, while the component stays mounted goes back to what the style declares, or to MapLibre's default, instead of staying on the map. Setting one to `undefined` no longer makes MapLibre reject the whole update, and unmounting afterwards puts back the style's light or sky in full (#67).
- A layer whose `beforeId` names a layer written after it is no longer reported as naming no layer when both mount in the same update after the map has loaded. A missing `beforeId` target is now reported once that update is over (#70).
- `bounds` on `<MapLibre>`, or in `options`, is no longer undone by the `center` and `zoom` given with it, which the map used to move back to once created. Bound camera props hold the fitted camera, and `bearing` is kept instead of being reset to 0 (#5).
- `padding` on `<MapLibre>` is compared by value, so an equal padding passed again, as a spread props object does whenever it is replaced, no longer calls `setPadding`, which stopped a camera move or a `<FitBounds>` fit in flight (#73).
- With `transformStyle` in `options`, a `mapStyle` assigned after a style failed to load, or while one was loading that then failed, loads and is transformed. On maplibre-gl 6.16 and later it never loaded: MapLibre waits for the style it replaces to load, which a failed one never does, and `status` stayed `'loading'` or showed the failed style's error (#32).
- `transformStyle` in `options` shapes every style on maplibre-gl before 6.16 too. The first style, which MapLibre takes the option for only from 6.16, and a `mapStyle` assigned before a style had loaded or after one failed, were shown untransformed (#32).
- Turning a gesture handler back on through `interactions` keeps the options it was created with in `options`, such as `scrollZoom: { around: 'center' }` or the inertia of `dragPan`, which MapLibre dropped when `enable` was called without them (#32).
- Changing `class` on a `<Marker>` with `content` adds and removes the app's classes alone. It replaced the marker element's whole class list, MapLibre's `maplibregl-marker` classes included, which position the marker through MapLibre's stylesheet, so the marker was drawn out of place (#78).
- Changing `class` on `<MapLibre>` adds and removes the app's classes alone. It replaced the container's whole class list, with MapLibre's `maplibregl-map`, which clips markers and popups to the map and sets its font, and any class MapLibre had added while the map ran. The server's HTML still carries `class` (#80).

### Changed

- A control rendered without `position` goes where MapLibre puts it, instead of top-right: `<ScaleControl>` and `<LogoControl>` move to bottom-left, `<AttributionControl>` to bottom-right, and a third-party control in `<Control>` to the corner its `getDefaultPosition()` names, when it has one. `<NavigationControl>`, `<GeolocateControl>`, `<FullscreenControl>`, `<GlobeControl>`, `<TerrainControl>` and `<CustomControl>` stay top-right. Pass `position="top-right"` to keep a control where it was (#23).
- The `InteractionRequest` type is wider: each handler takes `true`, `false` or the options its MapLibre `enable` takes, typed from the installed maplibre-gl, where it took a boolean alone. Code that reads a value from one as `boolean | undefined` needs to handle the options (#32).
- Taking a layer or a source out of the style no longer serialises the whole style each time, which unmounting many layers at once did once per layer (#56).

### Documentation

- The hover demo and the playground keep hover state with `manageHoverState`. The demo selects with `<FeatureEvents>` and clears the selection on a click on empty map, with no `bind:map`. The `<FeatureState>` examples show a selection beside that hover state instead of a hover written by hand, and the errors guide lists the new report (#37).
- The README and the reference say that the map follows a container shown after `display: none`, resized while hidden or resized with its parent, with no `map.resize()`, which maplibre-gl 6.10 and 6.19 both do, and that `bounds` given to a map created in a hidden container is fitted for 400 by 300 pixels (#35).
- The README and the reference no longer say that a `beforeId` naming no layer is always reported: it is not while a layer component with that id is mounted and waiting. The `fallback` and `onerror` descriptions say they are for any error the MapLibre `Map` constructor throws, not only a missing WebGL2 context.
- A cluster recipe in the README and on the `<GeoJSONSource>` page zooms into a clicked cluster with `<FeatureEvents>`, `bind:source` and the bound camera props. The page's live demo does that and lists the points of the clicked cluster with `getClusterLeaves`, with no `bind:map` (#34).
- The README and the reference say what MapLibre 6.6 to 6.19 added that needs nothing new from the library: `options.globalState` (6.14) for the values the style's own layers start from, beside `<GlobalState>`, which applies once the map has loaded; `zoomToUserAccuracy` on `<GeolocateControl>` (6.12); the layer properties and colours of 6.6, 6.18 and 6.19, which the layer components take through MapLibre's own types; and `font-faces` (6.7), which come with the style and can be added to every style with `transformStyle`. Specs pin each of them (#32).
- A new guide, GeoJSON data, and the README and the `<GeoJSONSource>` page say that `data` is compared by reference, so a change made in place, on `$state` data too, never reaches the map, and how to send a diff with `updateData` from `bind:source`: it needs feature ids or `promoteId`, it works on a clustered source, and it is gone when the library sends `data` again, after a new `data`, a recreate or a style swap, unless the same change is applied to `data` in place once `updateData` has resolved. The guide also has the cluster recipe and its demo (#19).
- The README, in a new Attribution HTML section, and the `<AttributionControl>` page say what MapLibre's sanitiser lets through of `customAttribution` and of each source's `attribution`: the elements and attributes on its allow list, links to any address and images from any address. They also say why the sources' attributions have no text option, and what to do instead (#7).
- A new guide, Accessibility, says what MapLibre 6.10 and 6.19 do on their own and what the new props add: the name, role and tab stop of the canvas, the keys the map takes, the names, roles and keys of default and custom markers, why a button inside a marker with a popup toggles it twice, the focus and close button of popups, which do not close on Escape or give focus back, and reduced motion, which MapLibre honours for every camera move the library makes. Its demo reaches three markers with Tab and selects them with Enter or Space. The README and the `<MapLibre>`, `<Marker>` and `<Popup>` pages say the same in short (#29).
- A test now checks the component reference against the code: it fails when a component takes a prop its page does not list, a page lists a prop the component does not take, a required prop is not marked required, or the two-way bindings differ from the props declared bindable. The props it found missing are listed now: `children` and `onerror` on `<MapLibre>`; `bind:control` on every control; `visualizeRoll` on `<NavigationControl>`, `pseudo` on `<FullscreenControl>`, and `fitBoundsOptions` and the events of `<GeolocateControl>`; every option of `<GeoJSONSource>`, `<VectorSource>`, `<RasterSource>` and `<RasterDEMSource>`; the remaining options of `<Marker>` and `<Popup>`; the transitions of `<Sky>` and `<Light>`; and `textFitWidth` and `textFitHeight` on `<Image>`. The `<GeolocateControl>` page no longer shows `showUserHeading`, which MapLibre does not have (#26).
- The README no longer says the package is at 0.1 (#26).
- A new guide, Selecting features, selects with a click through `<FeatureEvents>` and with a box dragged with Shift: the map's `onmousedown`, `onmousemove` and `onmouseup` draw the box, `preventDefault()` on the press keeps MapLibre from panning or zooming to a box of its own, and `queryRenderedFeatures` on the map the event carries, the one call to MapLibre, finds the features inside. Its demo, and a spec that runs the recipe, use no `bind:map` (#36).
- New guides: Setup, for SvelteKit and for a Svelte app built with Vite, with the stylesheet, the worker step and base paths; Server rendering, on what reaches the server's HTML, the map's container alone, the values the bindings start from, and how to avoid layout shift; and Content-Security-Policy, with what MapLibre needs, read from the source of maplibre-gl 6.10 and 6.19, and `setTrustedTypesPolicy` from 6.19 for pages that enforce Trusted Types. A spec pins what a map renders on the server. The README's CSP section no longer says MapLibre writes its scale control through `innerHTML`, which 6.10 and 6.19 do not (#26).
- A new guide, Migrating, maps the components and props of `svelte-maplibre` 2.1.0 and `svelte-maplibre-gl` 2.2.1, read from their published type declarations and sources, to this library's, and lists what has no equivalent (#26).
- The docs site has a changelog page, read from `CHANGELOG.md` when the site is built, with no new dependency (#26).
- Two new live demos, neither with `bind:map`: in the GeoJSON data guide, points that move by a new `data` each time or by `updateData` from `bind:source`; and in the layer order guide, a layer that `beforeId` puts below another by name (#26).

## 0.3.0

Sources, layers and style-level state now follow the component tree reliably, and the map reports its status and its failures.

### Requirements

- `maplibre-gl` 6.10 or later (was 6.0). From 6.7 a missing WebGL context is always a thrown error, and 6.9 and 6.10 fix two MapLibre defects that broke terrain across a style change.

### Added

- `<MapLibre>` has a `status` binding (`'loading'`, `'ready'` or `'error'`), an `error` binding with the error behind an `'error'` status, and a `fallback` snippet rendered in place of the map when it cannot be created. The `MapStatus` type is exported (#2, #3).

### Fixed

- Layers are drawn in the order they are written, however and whenever they mount: late, inside `{#if}`, or inside a keyed or unkeyed `{#each}` (#1).
- Changing `mapStyle` brings back nested layers, terrain and feature state, in order (#13).
- A layer attached with `source="id"`, and `<Terrain>` and `<FeatureState>`, wait for their source, survive the source being recreated, and are removed before it. Unmounting a source and its layer together no longer leaves the source behind (#14).
- A `beforeId` naming a layer that does not exist no longer loses the layer. It is drawn on top, reported once through `onerror`, and moves below the target if a layer component adds it later. Mounting a layer never calls `moveLayer` (#8).
- A `mapStyle` change made before the first load, or after a style failed to load, reaches the map (#15).
- A browser without WebGL no longer produces an uncaught error. `onerror` is called once, or the error is written to the console when there is no handler (#2).
- `<Light>`, `<Sky>`, `<Projection>` and `<GlobalState>` wait for a usable style instead of throwing while one is loading, and on unmount they restore the current style's value, not the previous style's. `<GlobalState>` now restores at all (#22, #59).
- Each camera prop keeps its own target until the map gets there. Setting `zoom` and then `center` during an animation no longer stops at an intermediate zoom (#18).
- Props that were read once now react, including being unset: `sourceLayer`, `metadata`, `minzoom` and `maxzoom` on layers; `padding` on the map; the optional settings of `<Marker>` and `<Popup>`; the metadata of `<Image>` (#20).
- A popup that is rebuilt because a constructor-only prop changed no longer calls `onclose`, and `className` changes without a rebuild (#43).
- Unmounting `<Light>` or `<Sky>` on a style that declares no light or sky, or only part of what the component set, no longer leaves the component's values on the map. What the style does not declare goes back to MapLibre's default (#60).
- Replacing a props object spread into a component, as in `<Layer {...props} />`, with one that holds the same values no longer takes the layer out of the style and adds it again. The same goes for custom layers, sources, `<FeatureState>`, `<Image>` and controls (#61).
- `onopen` on `<Popup>` is called for the first open of a popup that starts open, and no longer for the replacement a rebuild opens in its place (#62).

### Changed

- Sources update through MapLibre's setters where one covers the change (`tiles`, `url`, image and video `coordinates`, image `url`, cluster options), so their layers stay in the style. Other changes still recreate the source (#21).
- Changing `exaggeration` on `<Terrain>` is one `setTerrain` call (#22).
- A layer, terrain or feature state waiting for a source that no component provides is reported once through `onerror` and keeps waiting. A source that mounts in a later update than a layer naming it produces one such report (#55).
- Errors while adding a source or a layer reach `onerror` instead of being thrown out of an effect.
- Setting `minzoom` alone on a layer no longer also sets `maxzoom: 24`.
- Removing or recreating a source also removes layers added by hand that use it.
- Each layer component renders an empty `<div hidden data-maplibrex="layer">` beside the map container, which is how the library reads markup order. Server rendering emits none.
- `Source`, `Layer`, `CustomLayer`, `Terrain`, `FeatureState`, `Light`, `Sky`, `Projection` and `GlobalState` must be rendered inside `<MapLibre>`. A context built by hand with `setMapContext` is no longer enough for them.

### Documentation

- Docs site: guides to switching styles, layer order, and errors and fallback (#26).

## 0.2.0

Toolchain and packaging. No component changed: everything that was in the 0.1.1 package is byte-identical in this one.

### Added

- `maplibrex-svelte/vite`: a Vite plugin that serves MapLibre's worker in development and emits it in the build, for every maplibre-gl 6 release. Import `workerUrl` from `virtual:maplibrex-svelte/worker` and pass it to `setWorkerUrl`; the URL is correct under any base path. Types come from `maplibrex-svelte/vite/client`. `vite` is an optional peer dependency (#4).

### Changed

- The `svelte` peer dependency is now `^5.16.0`. The components pass arrays to `class`, which Svelte supports from 5.16; on earlier releases the class names came out joined into one (#24).
- The `engines` field is gone. It restricted the Node version of consuming apps, which a browser library does not depend on (#24).

### Internal

- Developed and tested against maplibre-gl 6.19. The suite also runs in CI on the oldest versions the peer ranges allow, Svelte 5.16.0 and maplibre-gl 6.0.0 (#24).
- The toolchain is on SvelteKit 3 and `@sveltejs/package` 3. Consumers do not need SvelteKit 3 (#30).
- New tests reproduce the known defects in style swapping, layer order, source handling and error reporting. They are marked as expected failures until 0.3.0 fixes them (#28).
- The docs site deploys only after CI passes on `main`, and `RELEASING.md` documents how to publish (#27).

## 0.1.1

Repairs only. No public API was added, removed or renamed.

### Fixed

- `Marker`, `Popup` and `CustomControl` no longer write an inline `style` attribute, so they work under a Content-Security-Policy without `style-src 'unsafe-inline'` (#11).
- `FeatureState` removes only the keys it set, on unmount and when a key leaves `state`. Two components on the same feature, such as hover and selection, no longer clear each other (#16).
- `Popup` stays open, and `bind:open` stays `true`, when a prop that forces the popup to be rebuilt changes (#17).
- `Popup` keeps MapLibre's defaults for options left unset: a close button, closing on a map click, and focus on open. Before, a popup with no props had none of the three (#42).
- Docs site: the component sidebar renders on the published site, and URLs with a trailing slash resolve (#25).

### Changed

- `GeoJSONSource` compares `data` by reference instead of walking it. Passing a new object calls `setData` even when its content is equal; passing the same object never does. Replace `data` to update it; changing it in place does not reach the map (#9).
- Docs site URLs now end in a slash. Unslashed URLs redirect.

### Documentation

- README: a quick start that runs as pasted, `onerror`, `options` being read once at creation, move events firing before any user interaction (#6), attribution being written as HTML (#7), and the Content-Security-Policy the library works under.
- Docs site: the Vite worker step, and corrections to the Marker, BackgroundLayer, Layer and map reference pages.

## 0.1.0

First release.
