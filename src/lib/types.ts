import type {
	GeoJSONFeature,
	MapEventType,
	MapGeoJSONFeature,
	MapLayerEventType,
	MapMouseEvent,
	MarkerEventType,
	PopupEventType
} from 'maplibre-gl';

/**
 * Turns an event map into `on<event>` callback props.
 *
 * Deriving the props from MapLibre's own event maps means a new upstream event
 * becomes available without touching this library, and every handler keeps its
 * exact payload type.
 */
export type EventProps<TEventMap> = {
	[K in keyof TEventMap as `on${K & string}`]?: (event: TEventMap[K]) => void;
};

/** Every map-level event, e.g. `onload`, `onmoveend`, `onerror`. */
export type MapEventProps = EventProps<MapEventType>;

/** Every layer-scoped event, e.g. `onclick`, `onmouseenter`, `onmouseleave`. */
export type LayerEventProps = EventProps<MapLayerEventType>;

/**
 * What a layer component does while the pointer is over one of its features.
 * A layer that uses none of these costs nothing per pointer move.
 */
export type LayerHoverProps = {
	/**
	 * The map's cursor while the pointer is over this layer, such as
	 * `'pointer'`. Where layers with one overlap, the top-most layer's wins.
	 * Whatever cursor the canvas had comes back once the pointer is over none.
	 */
	hoverCursor?: string;
	/**
	 * Keeps a `hover` feature state on the feature under the pointer, for
	 * paint expressions to read with `['feature-state', 'hover']`. Only the
	 * `hover` key is set and removed, so other state on the feature stays.
	 * Needs feature ids, or `promoteId` on the source; a feature without one
	 * gets no state, which is reported once through `onerror`.
	 * @defaultValue false
	 */
	manageHoverState?: boolean;
	/**
	 * Read-only binding: this layer's top-most feature under the pointer, or
	 * `null`. It changes only when the feature does, which is told by its id;
	 * without ids, every move over the layer writes it. Bind a variable that
	 * starts as `null`: one that holds `undefined` is not followed, so a layer
	 * nobody reads costs nothing per pointer move.
	 */
	hovered?: MapGeoJSONFeature | null;
};

/** `ondragstart`, `ondrag`, `ondragend`, `onclick`. */
export type MarkerEventProps = EventProps<MarkerEventType>;

/** `onopen`, `onclose`. */
export type PopupEventProps = EventProps<PopupEventType>;

/**
 * A pointer event on the map with the rendered features under the pointer,
 * as `<FeatureEvents>` hands it over. MapLibre's event is passed as it fired,
 * not extended: the map's other listeners receive the same object.
 */
export type FeatureEvent = {
	/** MapLibre's event: `point`, `lngLat`, `originalEvent`, `preventDefault()`. */
	event: MapMouseEvent;
	/**
	 * The rendered features under the pointer, of the layers asked for,
	 * top-most first. Empty when nothing is hit.
	 */
	features: MapGeoJSONFeature[];
};

/** What `<FeatureMarkers>` hands the snippet and `onclick` of a cluster. */
export type MarkerCluster = {
	/** The number of points in the cluster. */
	count: number;
	/**
	 * Moves the camera to the cluster, at the zoom at which it splits, which
	 * the source answers with `getClusterExpansionZoom`. A failure goes to
	 * `onerror`; the promise does not reject.
	 */
	expand: () => Promise<void>;
};

/** A marker of `<FeatureMarkers>` was clicked, or activated with Enter or Space. */
export type FeatureMarkerEvent = {
	feature: GeoJSONFeature;
	/** Set for the marker of a cluster. */
	cluster: MarkerCluster | null;
};

/** How a camera prop change is applied to the map. */
export type CameraMode = 'jump' | 'ease' | 'fly';

/**
 * Bounds as two corners, `[[west, south], [east, north]]`, the shape of
 * `LngLatBounds.toArray()`. A plain array, so it compares, copies and
 * serialises as one, and MapLibre takes it back wherever it takes bounds.
 */
export type LngLatBoundsTuple = [
	southWest: [lng: number, lat: number],
	northEast: [lng: number, lat: number]
];

/**
 * What `<MapLibre>` shows. `'loading'` until the first style is shown and
 * while a new `mapStyle` loads, `'ready'` once the map shows the current
 * `mapStyle`, `'error'` when the map could not be created or the current
 * `mapStyle` failed to load.
 */
export type MapStatus = 'loading' | 'ready' | 'error';
