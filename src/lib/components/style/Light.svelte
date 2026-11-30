<script lang="ts">
	import type { LightSpecification } from 'maplibre-gl';
	import { planStyleStateWrite, unsetKeys } from '../../internal/diff.js';
	import { holdStyleState } from '../../internal/style-state.svelte.js';

	type Props = LightSpecification;

	let light: Props = $props();

	// `setLight` changes only the keys it is given. A prop dropped or set to
	// `undefined` goes back to what the style declares, or is reset; MapLibre
	// resets a key given `undefined`, which its validation rejects, and there
	// is no value in that call to validate.
	//
	// Unmounting puts back the light of the style shown at that moment, which
	// may declare no light, or less of it than this component set, so the
	// other keys are reset first.
	holdStyleState({
		name: '<Light>',
		value: () => ({ ...light }),
		snapshot: (map) => map.getLight(),
		write: (map, next, last, held) => {
			const { values, reset } = planStyleStateWrite(next, last, held);
			if (reset) map.setLight(reset, { validate: false });
			map.setLight(values);
		},
		restore: (map, previous, last) => {
			map.setLight(unsetKeys(last, previous), { validate: false });
			map.setLight(previous);
		}
	});
</script>
