<script lang="ts">
	import { AttributionControl as MapLibreAttributionControl } from 'maplibre-gl';
	import type { ControlPosition, AttributionControlOptions } from 'maplibre-gl';
	import { escapeHtml } from '../../internal/html.js';
	import Control from './Control.svelte';

	type Props = AttributionControlOptions & {
		/**
		 * Credits shown beside the attribution of each source the map draws,
		 * and written as HTML, as those are. MapLibre sanitises both first,
		 * with an allow list of tags and attributes, links and images limited
		 * to http, https and mailto, which still lets through links to any
		 * address and images from any address. The library requires
		 * maplibre-gl 6.20 because on earlier releases hostile markup runs
		 * script in Firefox: a form named `body` makes the sanitiser skip what
		 * it holds. For credits you do not control, use
		 * `customAttributionText`.
		 */
		customAttribution?: string | string[];
		/**
		 * Credits shown as plain text beside `customAttribution`. Markup in
		 * them is escaped, so it shows as the characters it is made of on
		 * every maplibre-gl release. For credits that come from data you do
		 * not control.
		 */
		customAttributionText?: string | string[];
		/**
		 * Unset, the corner MapLibre gives this control.
		 * @defaultValue 'bottom-right'
		 */
		position?: ControlPosition;
		/** Read-only binding to the underlying control, for imperative calls. */
		control?: MapLibreAttributionControl | null;
	};

	let { position, control = $bindable(null), customAttributionText, ...options }: Props = $props();

	function asList(value: string | string[] | undefined): string[] {
		if (value === undefined) return [];
		return Array.isArray(value) ? value : [value];
	}

	// MapLibre has no text option, so the text is escaped and handed over as
	// one more custom attribution, which its sanitiser parses into text alone.
	const resolved = $derived<AttributionControlOptions>(
		customAttributionText === undefined
			? options
			: {
					...options,
					customAttribution: [
						...asList(options.customAttribution),
						...asList(customAttributionText).map(escapeHtml)
					]
				}
	);
</script>

<Control
	factory={(resolved: AttributionControlOptions) => new MapLibreAttributionControl(resolved)}
	options={resolved}
	{position}
	bind:control
/>
