<script lang="ts">
	import type { SkySpecification } from 'maplibre-gl';
	import { planStyleStateWrite, unsetKeys } from '../../internal/diff.js';
	import { holdStyleState } from '../../internal/style-state.svelte.js';

	type Props = SkySpecification;

	let sky: Props = $props();

	// `setSky` changes only the keys it is given. A prop dropped or set to
	// `undefined` goes back to what the style declares, or is reset; MapLibre
	// resets a key given `undefined`, which its validation rejects, and there
	// is no value in that call to validate. The reset goes first: the sky the
	// style reports is the one given last.
	//
	// Unmounting puts back the sky of the style shown at that moment, which may
	// declare no sky, or less of it than this component set, so the other keys
	// are reset first. Given no sky at all, MapLibre then puts back the sky it
	// draws for a style without one.
	holdStyleState({
		name: '<Sky>',
		value: () => ({ ...sky }),
		snapshot: (map) => map.getSky(),
		write: (map, next, last, held) => {
			const { values, reset } = planStyleStateWrite(next, last, held);
			if (reset) map.setSky(reset, { validate: false });
			map.setSky(values);
		},
		restore: (map, previous, last) => {
			map.setSky(unsetKeys(last, previous), { validate: false });
			map.setSky(previous);
		}
	});
</script>
