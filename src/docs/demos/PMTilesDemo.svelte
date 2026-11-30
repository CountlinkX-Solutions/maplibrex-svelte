<script lang="ts">
	import type {
		ExpressionSpecification,
		FilterSpecification,
		StyleSpecification
	} from 'maplibre-gl';
	import { FetchSource, PMTiles, type Source } from 'pmtiles';
	import { FillLayer, LineLayer, MapLibre, NavigationControl, VectorSource } from '#lib/index.js';
	import { PMTilesProtocol } from '#lib/pmtiles/index.js';
	import DemoFrame from '../ui/DemoFrame.svelte';
	import { DemoMapState } from '../ui/demo-map.svelte.js';

	/**
	 * An OpenStreetMap extract of Florence in the Protomaps basemap schema,
	 * which the PMTiles project serves from pmtiles.io for its own examples,
	 * as does MapLibre's PMTiles example. The host answers range requests from
	 * any origin, and a CORS preflight with 405, which no browser sends here:
	 * pmtiles asks for one byte range at a time, a `Range` header browsers let
	 * through without one from Chrome 99, Firefox 117 and Safari 16.
	 */
	const FLORENCE = 'https://pmtiles.io/protomaps(vector)ODbL_firenze.pmtiles';

	const ATTRIBUTION =
		'<a href="https://www.openstreetmap.org/copyright" target="_blank">&copy; OpenStreetMap contributors</a>';

	const style: StyleSpecification = {
		version: 8,
		sources: {},
		layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#e8e4da' } }]
	};

	let requests = $state(0);
	let fetched = $state(0);

	// The archive goes in through `archives` with a source that counts what it
	// fetches. Without it, a URL alone works: pmtiles fetches it the same way.
	const fetchSource = new FetchSource(FLORENCE);
	const counting: Source = {
		getKey: () => fetchSource.getKey(),
		async getBytes(offset, length, signal, etag) {
			const response = await fetchSource.getBytes(offset, length, signal, etag);
			requests += 1;
			fetched += response.data.byteLength;
			return response;
		}
	};
	const archives = [new PMTiles(counting)];

	const kinds = (...values: string[]): FilterSpecification => [
		'in',
		['get', 'pmap:kind'],
		['literal', values]
	];
	const width = (low: number, high: number): ExpressionSpecification => [
		'interpolate',
		['linear'],
		['zoom'],
		13,
		low,
		17,
		high
	];

	const mapState = new DemoMapState();
</script>

<PMTilesProtocol {archives} />

<DemoFrame
	map={mapState}
	title="A city from one file, read by range"
	caption="Every street, park and building here comes from one PMTiles archive: an OpenStreetMap extract of Florence that the PMTiles project serves from pmtiles.io for its own examples, so the demo depends on that host. There is no tile server. For each tile the map asks for, pmtiles reads the byte range that holds it, and the counters show how little of the file that is."
>
	<MapLibre
		mapStyle={style}
		center={[11.2551, 43.7696]}
		zoom={14.3}
		minZoom={12}
		maxBounds={[
			[11.19, 43.73],
			[11.32, 43.81]
		]}
		bind:status={mapState.status}
		bind:error={mapState.error}
		onerror={mapState.onerror}
	>
		<NavigationControl />

		<VectorSource id="florence" url={`pmtiles://${FLORENCE}`} attribution={ATTRIBUTION}>
			<FillLayer id="florence-earth" sourceLayer="earth" paint={{ 'fill-color': '#f4f1ea' }} />
			<FillLayer
				id="florence-green"
				sourceLayer="landuse"
				filter={kinds('park', 'garden', 'grass', 'cemetery', 'pitch', 'wood', 'forest')}
				paint={{ 'fill-color': '#cfe3c2' }}
			/>
			<FillLayer id="florence-water" sourceLayer="water" paint={{ 'fill-color': '#9cc6df' }} />
			<FillLayer
				id="florence-buildings"
				sourceLayer="buildings"
				paint={{ 'fill-color': '#d8cfc2', 'fill-outline-color': '#c2b6a5' }}
			/>
			<LineLayer
				id="florence-streets"
				sourceLayer="roads"
				filter={kinds('minor_road', 'other', 'path')}
				paint={{ 'line-color': '#ffffff', 'line-width': width(0.5, 5) }}
			/>
			<LineLayer
				id="florence-main-roads"
				sourceLayer="roads"
				filter={kinds('highway', 'major_road', 'medium_road')}
				paint={{ 'line-color': '#f0c36a', 'line-width': width(1.5, 9) }}
			/>
		</VectorSource>
	</MapLibre>

	{#snippet controls()}
		<span><strong>range requests</strong> {requests}</span>
		<span><strong>fetched</strong> {(fetched / 1024).toFixed(0)} kB</span>
		<span><code>pmtiles://…/protomaps(vector)ODbL_firenze.pmtiles</code></span>
	{/snippet}
</DemoFrame>
