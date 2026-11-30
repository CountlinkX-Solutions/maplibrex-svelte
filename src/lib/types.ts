import type {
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

/** How a camera prop change is applied to the map. */
export type CameraMode = 'jump' | 'ease' | 'fly';

/**
 * What `<MapLibre>` shows. `'loading'` until the first style is shown and
 * while a new `mapStyle` loads, `'ready'` once the map shows the current
 * `mapStyle`, `'error'` when the map could not be created or the current
 * `mapStyle` failed to load.
 */
export type MapStatus = 'loading' | 'ready' | 'error';
