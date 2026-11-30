/**
 * The guides on the documentation site, in reading order.
 *
 * Each entry gets a page at `/guides/<slug>/`, prerendered, and a link in the
 * sidebar. The text of a guide is a Svelte component under `guides/`, keyed
 * by the same slug in `guides/index.ts`. Like the component registry, this is
 * written by hand: every statement in a guide is checked against the code and
 * its specs, so update the guide when the behaviour it describes changes.
 */

export type GuideDoc = {
	slug: string;
	title: string;
	/** One sentence, leading with what the reader can rely on. */
	summary: string;
};

export const GUIDES: GuideDoc[] = [
	{
		slug: 'setup',
		title: 'Setup',
		summary:
			'Install two packages, load one stylesheet and give MapLibre its worker, in SvelteKit or Vite, under any base path.'
	},
	{
		slug: 'server-rendering',
		title: 'Server rendering',
		summary:
			"Pages with a map render on the server and prerender: the server writes the map's empty container, and the map is created in the browser."
	},
	{
		slug: 'switching-styles',
		title: 'Switching styles',
		summary:
			'Change mapStyle whenever you like. The map stays, and what your components put on it comes back on the new style.'
	},
	{
		slug: 'layer-order',
		title: 'Layer order',
		summary:
			'Layers are drawn in the order you write them, whenever each one mounts. beforeId places a single layer by name instead.'
	},
	{
		slug: 'errors-and-fallback',
		title: 'Errors and fallback',
		summary:
			'Failures reach onerror and the status binding instead of being thrown, and a fallback snippet stands in for a map that cannot be created.'
	},
	{
		slug: 'geojson-data',
		title: 'GeoJSON data',
		summary:
			'Replace data to send it whole, send a diff with updateData for a large collection, and zoom into a clicked cluster, all without the raw map.'
	},
	{
		slug: 'selecting-features',
		title: 'Selecting features',
		summary:
			'Select a feature with a click and clear the selection on empty map without the raw map, and select every feature in a box dragged with Shift with one MapLibre call.'
	},
	{
		slug: 'many-markers',
		title: 'Many markers',
		summary:
			'When a Marker per point stops being enough, when FeatureMarkers takes over, and when to draw the points with a layer instead, with numbers measured on one machine.'
	},
	{
		slug: 'integrations',
		title: 'Integrations',
		summary:
			'PMTiles, contour lines, deck.gl and Terra Draw, each from an entry of its own: the import path, the install line, the versions, and what each does on a style swap, on the server and under a Content-Security-Policy.'
	},
	{
		slug: 'accessibility',
		title: 'Accessibility',
		summary:
			'Name the map, reach and use your markers from the keyboard, and know what MapLibre already does for keys, popups and reduced motion.'
	},
	{
		slug: 'content-security-policy',
		title: 'Content-Security-Policy',
		summary:
			'The library adds no inline styles or scripts. MapLibre needs a worker, data: images and its hosts, and from 6.19 takes a Trusted Types policy.'
	},
	{
		slug: 'migrating',
		title: 'Migrating',
		summary:
			'Most of a move from svelte-maplibre or svelte-maplibre-gl is renaming: the props, components and integrations each maps to, what behaves differently, and what has no equivalent. Also what this library deprecates.'
	}
];

export function findGuide(slug: string): GuideDoc | undefined {
	return GUIDES.find((guide) => guide.slug === slug);
}

/** Previous and next in reading order, for the pager at the foot of a guide. */
export function guideSiblings(slug: string): { previous?: GuideDoc; next?: GuideDoc } {
	const index = GUIDES.findIndex((guide) => guide.slug === slug);

	return {
		previous: index > 0 ? GUIDES[index - 1] : undefined,
		next: index >= 0 && index < GUIDES.length - 1 ? GUIDES[index + 1] : undefined
	};
}
