import type { Layer, LayersList } from '@deck.gl/core';

/**
 * The layers `<DeckOverlay>` hands deck.gl, worked out from the app's list.
 * deck.gl layers are descriptors: deck matches a new one to the one it holds
 * by id and moves the state over, so a copy with the same props draws the
 * same, from the same buffers.
 */

/** A layer `placeable` put on top, and the layer it waits for. */
export type Waiting = { id: string; beforeId: string };

/** The layers of `list`, as deck reads it: nested lists flattened, empty entries left out. */
export function flattenLayers(list: LayersList | undefined): Layer[] {
	const layers: Layer[] = [];
	const walk = (items: LayersList) => {
		for (const item of items) {
			if (Array.isArray(item)) walk(item);
			else if (item) layers.push(item as Layer);
		}
	};
	if (list) walk(list);
	return layers;
}

/**
 * Hands one deck the app's layers. deck refuses to initialize a layer object
 * that another deck initialized ("finalized layer cannot be reused"), as
 * when an overlay is replaced, or remounted with layers the app made once,
 * so such a layer is copied the first time this deck sees it, and the same
 * copy is handed over for as long as the layer stays in the list. A layer
 * no deck had is handed over as it is, then and after its deck initialized
 * it. One that left the list counts as new when it comes back.
 *
 * Known by object, not by what deck holds: deck reads a list only on its
 * next frame, and may never read one replaced before then.
 */
export function createHandOver(): (layers: Layer[]) => Layer[] {
	let asIs = new Set<Layer>();
	let copies = new Map<Layer, Layer>();

	return (layers) => {
		const nextAsIs = new Set<Layer>();
		const nextCopies = new Map<Layer, Layer>();

		const handed = layers.map((layer) => {
			const copied = copies.get(layer) ?? nextCopies.get(layer);
			if (copied) {
				nextCopies.set(layer, copied);
				return copied;
			}
			if (asIs.has(layer) || nextAsIs.has(layer) || !layer.internalState) {
				nextAsIs.add(layer);
				return layer;
			}
			const fresh = copy(layer);
			nextCopies.set(layer, fresh);
			return fresh;
		});

		asIs = nextAsIs;
		copies = nextCopies;
		return handed;
	};
}

/**
 * Splits off, in interleaved mode, the layers whose `beforeId` names a layer
 * the style does not hold, which deck.gl would add before it anyway, and
 * MapLibre refuse with an error, again on every change of the style. Each is
 * handed over without its `beforeId`, on top, as the library places a layer
 * whose `beforeId` is missing, and listed as waiting.
 */
export function placeable(
	layers: Layer[],
	inStyle: (id: string) => boolean
): { layers: Layer[]; waiting: Waiting[] } {
	const waiting: Waiting[] = [];
	const placed = layers.map((layer) => {
		const beforeId = (layer.props as { beforeId?: string }).beforeId;
		if (!beforeId || inStyle(beforeId)) return layer;

		waiting.push({ id: layer.id, beforeId });
		return copy(layer, { beforeId: undefined });
	});
	return { layers: placed, waiting };
}

function copy(layer: Layer, props: Record<string, unknown> = {}): Layer {
	return layer.clone(props);
}
