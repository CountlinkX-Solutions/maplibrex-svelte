import type { Component } from 'svelte';
import Accessibility from './Accessibility.svelte';
import ContentSecurityPolicy from './ContentSecurityPolicy.svelte';
import ErrorsAndFallback from './ErrorsAndFallback.svelte';
import GeoJSONData from './GeoJSONData.svelte';
import Integrations from './Integrations.svelte';
import LayerOrder from './LayerOrder.svelte';
import ManyMarkers from './ManyMarkers.svelte';
import Migrating from './Migrating.svelte';
import SelectingFeatures from './SelectingFeatures.svelte';
import ServerRendering from './ServerRendering.svelte';
import Setup from './Setup.svelte';
import SwitchingStyles from './SwitchingStyles.svelte';

/** The text of each guide. Keys match `GuideDoc.slug` in `../guides.ts`. */
export const GUIDE_PAGES: Record<string, Component> = {
	setup: Setup,
	'server-rendering': ServerRendering,
	'switching-styles': SwitchingStyles,
	'layer-order': LayerOrder,
	'errors-and-fallback': ErrorsAndFallback,
	'geojson-data': GeoJSONData,
	'selecting-features': SelectingFeatures,
	'many-markers': ManyMarkers,
	integrations: Integrations,
	accessibility: Accessibility,
	'content-security-policy': ContentSecurityPolicy,
	migrating: Migrating
};
