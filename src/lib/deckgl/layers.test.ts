import { describe, expect, it } from 'vitest';
import type { Layer } from '@deck.gl/core';
import { ScatterplotLayer } from '@deck.gl/layers';
import { createHandOver, flattenLayers, placeable } from './layers.js';

/**
 * The layers `<DeckOverlay>` hands deck.gl: flattened, copied where deck
 * would refuse the app's object, and held on top while the layer their
 * `beforeId` names is not in the style.
 */

type Dot = { position: [number, number] };

function dots(id: string, beforeId?: string): Layer {
	return new ScatterplotLayer<Dot>({
		id,
		data: [{ position: [0, 0] }],
		getPosition: (dot) => dot.position,
		...(beforeId ? { beforeId } : {})
	});
}

/** What deck leaves on a layer it initialized, which it refuses to initialize again. */
function usedByADeck(layer: Layer): Layer {
	layer.internalState = {} as never;
	return layer;
}

const beforeIdOf = (layer: Layer) => (layer.props as { beforeId?: string }).beforeId;

describe('flattenLayers', () => {
	it('flattens nested lists and leaves out empty entries, as deck does', () => {
		const [a, b, c] = [dots('a'), dots('b'), dots('c')];

		expect(flattenLayers([a, null, [b, false, [undefined, c]]]).map((layer) => layer.id)).toEqual([
			'a',
			'b',
			'c'
		]);
		expect(flattenLayers(undefined)).toEqual([]);
	});
});

describe('createHandOver', () => {
	it('hands over a layer no deck has initialized as it is, and again once its deck has', () => {
		const handOver = createHandOver();
		const fresh = dots('fresh');

		expect(handOver([fresh])[0] === fresh).toBe(true);
		// Its deck initialized it, and the app hands the same object again.
		usedByADeck(fresh);
		expect(handOver([fresh])[0] === fresh).toBe(true);
	});

	it('copies a layer another deck initialized, and hands over that copy while the layer stays', () => {
		const handOver = createHandOver();
		const used = usedByADeck(dots('used', 'water'));

		const [copy] = handOver([used]);

		expect(copy === used).toBe(false);
		expect(copy.id).toBe('used');
		expect(copy.internalState).toBeNull();
		expect(copy.props.data).toBe(used.props.data);
		expect(beforeIdOf(copy)).toBe('water');
		expect(handOver([dots('other'), used])[1] === copy).toBe(true);
	});

	it('copies a layer that left the list and comes back initialized', () => {
		const handOver = createHandOver();
		const layer = dots('layer');
		handOver([layer]);
		usedByADeck(layer);

		handOver([]);
		const [back] = handOver([layer]);

		expect(back === layer).toBe(false);
		expect(back.internalState).toBeNull();
	});
});

describe('placeable', () => {
	it('keeps a layer with no beforeId, or one whose target is in the style', () => {
		const top = dots('top');
		const under = dots('under', 'water');

		const { layers, waiting } = placeable([top, under], (id) => id === 'water');

		expect(layers[0] === top).toBe(true);
		expect(layers[1] === under).toBe(true);
		expect(waiting).toEqual([]);
	});

	it('puts a layer whose target is missing on top, and lists it as waiting', () => {
		const top = dots('top');
		const under = dots('under', 'water');

		const { layers, waiting } = placeable([top, under], () => false);

		expect(layers.map((layer) => [layer.id, beforeIdOf(layer)])).toEqual([
			['top', undefined],
			['under', undefined]
		]);
		expect(layers[1] === under).toBe(false);
		expect(layers[1].props.data).toBe(under.props.data);
		expect(waiting).toEqual([{ id: 'under', beforeId: 'water' }]);
	});
});
