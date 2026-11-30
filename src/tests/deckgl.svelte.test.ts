import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { PickingInfo } from '@deck.gl/core';
import { ScatterplotLayer } from '@deck.gl/layers';
import type { MapLibreOverlay } from '@deck.gl/maplibre';
import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import DeckStack from './fixtures/DeckStack.svelte';
import {
	WAIT,
	captureUncaughtErrors,
	createEpochProbe,
	createMapErrorLog,
	settle,
	swapStyle
} from './fixtures/lifecycle.js';
import { moveMouse } from './fixtures/pointer.js';

/**
 * `<DeckOverlay>` from `maplibrex-svelte/deckgl` against a real map and the
 * real deck.gl, drawing dots generated in the test with a scatterplot layer.
 * A dot is found where it is drawn by picking it through the overlay, and a
 * layer shows it was drawn by counting the calls to its `draw`, which deck
 * makes for the map's frames in interleaved mode and for its own canvas
 * otherwise.
 */

type StackProps = Omit<ComponentProps<typeof DeckStack>, 'onmapready' | 'onerror' | 'onepoch'>;

type Dot = { name: string; position: [number, number] };

// On the 200-pixel map at zoom 2 on [0, 0], 57 pixels either side of the centre.
const WEST: Dot = { name: 'west', position: [-10, 0] };
const EAST: Dot = { name: 'east', position: [10, 0] };

/** Draw calls per layer id, counted by every `CountedScatterplotLayer`. */
const draws = new Map<string, number>();

class CountedScatterplotLayer extends ScatterplotLayer<Dot> {
	static layerName = 'CountedScatterplotLayer';

	draw(options: Parameters<ScatterplotLayer<Dot>['draw']>[0]) {
		draws.set(this.id, (draws.get(this.id) ?? 0) + 1);
		super.draw(options);
	}
}

/** A layer of 8-pixel dots, pickable, and counted when drawn. */
function dots(id: string, data: Dot[], props: { beforeId?: string } = {}) {
	return new CountedScatterplotLayer({
		id,
		data,
		getPosition: (dot) => dot.position,
		getRadius: 8,
		radiusUnits: 'pixels',
		getFillColor: [200, 30, 30],
		pickable: true,
		...props
	});
}

/** A number per overlay, so tests compare overlays without comparing deck instances. */
const overlayIds = new WeakMap<object, number>();
let lastOverlayId = 0;
function idOf(overlay: MapLibreOverlay | null): number | null {
	if (!overlay) return null;
	if (!overlayIds.has(overlay)) overlayIds.set(overlay, (lastOverlayId += 1));
	return overlayIds.get(overlay)!;
}

const styleB: StyleSpecification = {
	version: 8,
	sources: {},
	layers: [{ id: 'base-b', type: 'background', paint: { 'background-color': '#000000' } }]
};

async function mount(props: StackProps) {
	let map: MapLibreMap | null = null;
	let overlay: MapLibreOverlay | null = null;
	const errors = createMapErrorLog();
	const probe = createEpochProbe();

	const screen = await render(DeckStack, {
		...props,
		onerror: errors.onerror,
		onepoch: probe.onepoch,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		},
		onoverlay: (instance: MapLibreOverlay | null) => {
			overlay = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);

	return {
		screen,
		map: map as unknown as MapLibreMap,
		errors,
		probe,
		/** The overlay `bind:overlay` holds now: read it through the result, not a copy of it. */
		get overlay() {
			return overlay as MapLibreOverlay | null;
		}
	};
}

/** The name of the dot the overlay picks where `dot` is on the map, or `null`. */
function pickAt(map: MapLibreMap, overlay: MapLibreOverlay | null, dot: Dot): string | null {
	if (!overlay) throw new Error('No overlay is bound.');
	const { x, y } = map.project(dot.position);
	const info = overlay.pickObject({ x, y, radius: 0 });
	return (info?.object as Dot | undefined)?.name ?? null;
}

/** Waits for deck to have loaded and to pick `dot` where it is on the map. */
async function picked(map: MapLibreMap, read: () => MapLibreOverlay | null, dot: Dot) {
	// `pickObject` throws until deck has created its device.
	await vi.waitFor(() => expect(pickAt(map, read(), dot)).toBe(dot.name), WAIT);
}

/** The canvases in the map's container: MapLibre's own, and deck's in overlaid mode. */
function canvases(map: MapLibreMap): number {
	return map.getContainer().querySelectorAll('canvas').length;
}

/** The ids of the layers in the style, bottom first. */
function order(map: MapLibreMap): string[] {
	return map.getLayersOrder();
}

const DECK_TOP = 'deck-maplibre-layer-group-last';
const deckBefore = (id: string) => `deck-maplibre-layer-group-before:${id}`;

/** The deck layer groups in the style: MapLibre custom layers that draw deck's layers. */
function deckGroups(map: MapLibreMap): string[] {
	return order(map).filter((id) => id.startsWith('deck-maplibre-layer-group'));
}

/**
 * A left click at `dot`, as a browser fires it. deck's own pointer input,
 * which reads the map's canvas in interleaved mode, starts a press only on a
 * `pointerdown` with a button held, which the shared `clickMouse` leaves out.
 */
function click(map: MapLibreMap, dot: Dot) {
	const box = map.getCanvasContainer().getBoundingClientRect();
	const point = map.project(dot.position);
	const at = { clientX: box.left + point.x, clientY: box.top + point.y, bubbles: true };
	const pointer = { ...at, pointerId: 1, pointerType: 'mouse', isPrimary: true };
	const canvas = map.getCanvas();

	canvas.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, button: 0, buttons: 1 }));
	canvas.dispatchEvent(new MouseEvent('mousedown', { ...at, button: 0, buttons: 1 }));
	canvas.dispatchEvent(new PointerEvent('pointerup', { ...pointer, button: 0, buttons: 0 }));
	canvas.dispatchEvent(new MouseEvent('mouseup', { ...at, button: 0 }));
	canvas.dispatchEvent(new MouseEvent('click', { ...at, button: 0 }));
}

/** Waits for the layer `id` to be drawn after the camera moves, in a frame after now. */
async function drawnAfterMove(map: MapLibreMap, id: string) {
	const before = draws.get(id) ?? 0;
	map.jumpTo({ center: [1, 0] });
	await vi.waitFor(() => expect(draws.get(id) ?? 0).toBeGreaterThan(before), WAIT);
	map.jumpTo({ center: [0, 0] });
	await settle();
}

describe('<DeckOverlay> overlaid, the default', () => {
	it('draws its layers on a canvas of its own over the map, where they are picked', async () => {
		const stack = await mount({ layers: [dots('dots', [WEST])] });
		const { map, errors } = stack;

		await picked(map, () => stack.overlay, WEST);
		expect(pickAt(map, stack.overlay, EAST)).toBeNull();
		expect(canvases(map)).toBe(2);
		expect(stack.overlay!.getCanvas() === map.getCanvas()).toBe(false);
		expect(deckGroups(map)).toEqual([]);
		await drawnAfterMove(map, 'dots');
		expect(errors.messages()).toEqual([]);
	});

	it('takes its canvas away when it unmounts, and draws the same layers when mounted again', async () => {
		const stack = await mount({ layers: [dots('dots', [WEST])] });
		const { screen, map, errors } = stack;
		await picked(map, () => stack.overlay, WEST);
		const overlay = stack.overlay!;

		await screen.rerender({ show: false });
		await settle();

		expect(stack.overlay).toBeNull();
		expect(canvases(map)).toBe(1);
		// Off the map, the overlay has no canvas to give.
		expect(overlay.getCanvas()).toBeNull();

		// The layer objects the first deck drew, which deck would not take again.
		await screen.rerender({ show: true });
		await vi.waitFor(() => expect(idOf(stack.overlay)).not.toBe(idOf(overlay)), WAIT);
		await picked(map, () => stack.overlay, WEST);
		expect(canvases(map)).toBe(2);
		expect(errors.messages()).toEqual([]);
	});
});

describe('<DeckOverlay> interleaved', () => {
	it("draws its layers in the map's canvas, as layers of the style, where they are picked", async () => {
		const stack = await mount({
			interleaved: true,
			layers: [dots('dots', [WEST])]
		});
		const { map, errors } = stack;

		await picked(map, () => stack.overlay, WEST);
		expect(canvases(map)).toBe(1);
		expect(stack.overlay!.getCanvas() === map.getCanvas()).toBe(true);
		// deck.gl adds its layers to the style once the sources have loaded.
		await vi.waitFor(() => expect(order(map)).toEqual(['base', 'lib-a', 'lib-b', DECK_TOP]), WAIT);
		await drawnAfterMove(map, 'dots');
		expect(errors.messages()).toEqual([]);
	});

	it('takes its layers out of the style when it unmounts, and draws them when mounted again', async () => {
		const stack = await mount({
			interleaved: true,
			layers: [dots('dots', [WEST])]
		});
		const { screen, map, errors } = stack;
		await picked(map, () => stack.overlay, WEST);
		await vi.waitFor(() => expect(deckGroups(map)).toEqual([DECK_TOP]), WAIT);
		const overlay = stack.overlay!;

		await screen.rerender({ show: false });
		await settle();

		expect(stack.overlay).toBeNull();
		expect(deckGroups(map)).toEqual([]);
		expect(overlay.getCanvas()).toBeNull();

		await screen.rerender({ show: true });
		await vi.waitFor(() => expect(idOf(stack.overlay)).not.toBe(idOf(overlay)), WAIT);
		await picked(map, () => stack.overlay, WEST);
		await vi.waitFor(() => expect(deckGroups(map)).toEqual([DECK_TOP]), WAIT);
		await drawnAfterMove(map, 'dots');
		expect(errors.messages()).toEqual([]);
	});
});

describe('<DeckOverlay> props', () => {
	it.each([false, true])(
		'hands a new layers list to the same overlay (interleaved: %s)',
		async (interleaved) => {
			const stack = await mount({
				interleaved,
				layers: [dots('dots', [WEST])]
			});
			const { screen, map, errors } = stack;
			await picked(map, () => stack.overlay, WEST);
			const first = idOf(stack.overlay);

			await screen.rerender({ layers: [dots('dots', [EAST])] });
			await settle();

			await picked(map, () => stack.overlay, EAST);
			expect(pickAt(map, stack.overlay, WEST)).toBeNull();
			expect(idOf(stack.overlay)).toBe(first);
			expect(errors.messages()).toEqual([]);
		}
	);

	it('follows a layers list of the app changed in place', async () => {
		const layers = $state([dots('west', [WEST])]);
		const stack = await mount({ layers });
		const { map, errors } = stack;
		await picked(map, () => stack.overlay, WEST);
		const first = idOf(stack.overlay);

		layers.push(dots('east', [EAST]));
		await settle();

		await picked(map, () => stack.overlay, EAST);
		expect(pickAt(map, stack.overlay, WEST)).toBe('west');
		expect(idOf(stack.overlay)).toBe(first);
		expect(errors.messages()).toEqual([]);
	});

	it("hands other deck props to the same overlay, and an unset one goes back to deck's default", async () => {
		const hovered: Array<string | null> = [];
		const onHover = (info: PickingInfo<Dot>) => {
			hovered.push(info.object?.name ?? null);
		};
		const stack = await mount({
			layers: [dots('dots', [WEST])],
			pickingRadius: 20,
			onHover
		});
		const { screen, map } = stack;
		await picked(map, () => stack.overlay, WEST);
		const first = idOf(stack.overlay);
		// 12 pixels right of the centre of an 8-pixel dot: inside 20 pixels only.
		const near = map.unproject(map.project(WEST.position).add({ x: 12, y: 0 } as never));

		moveMouse(map, near);
		await vi.waitFor(() => expect(hovered.at(-1)).toBe('west'), WAIT);

		await screen.rerender({ pickingRadius: undefined });
		await settle();
		// deck picks once a frame, for the last move.
		moveMouse(map, near);
		await vi.waitFor(() => expect(hovered.at(-1)).toBeNull(), WAIT);

		await screen.rerender({ onHover: undefined });
		await settle();
		const count = hovered.length;
		moveMouse(map, WEST.position);
		await settle();
		await settle();

		expect(hovered.length).toBe(count);
		expect(idOf(stack.overlay)).toBe(first);
	});

	it.each([false, true])(
		"passes deck's pointer events through: onClick, onHover and getTooltip (interleaved: %s)",
		async (interleaved) => {
			const clicked: Array<string | null> = [];
			const hovered: Array<string | null> = [];
			const stack = await mount({
				interleaved,
				layers: [dots('dots', [WEST])],
				onClick: (info: PickingInfo<Dot>) => {
					clicked.push(info.object?.name ?? null);
				},
				onHover: (info: PickingInfo<Dot>) => {
					hovered.push(info.object?.name ?? null);
				},
				getTooltip: (info: PickingInfo<Dot>) => (info.object ? `dot ${info.object.name}` : null)
			});
			const { map } = stack;
			await picked(map, () => stack.overlay, WEST);

			moveMouse(map, WEST.position);
			await vi.waitFor(() => expect(hovered.at(-1)).toBe('west'), WAIT);
			await vi.waitFor(() => expect(map.getContainer().textContent).toContain('dot west'), WAIT);

			let mapClicks = 0;
			map.on('click', () => {
				mapClicks += 1;
			});
			click(map, WEST);
			await vi.waitFor(() => expect(clicked).toEqual(['west']), WAIT);
			// MapLibre's own click fires for the same pointer.
			expect(mapClicks).toBe(1);
		}
	);

	it('makes a new overlay when interleaved changes, and takes the old one away', async () => {
		const stack = await mount({ layers: [dots('dots', [WEST])] });
		const { screen, map, errors } = stack;
		await picked(map, () => stack.overlay, WEST);
		const overlaid = stack.overlay!;

		await screen.rerender({ interleaved: true });
		await settle();

		await picked(map, () => stack.overlay, WEST);
		const interleaved = stack.overlay!;
		expect(idOf(interleaved)).not.toBe(idOf(overlaid));
		expect(overlaid.getCanvas()).toBeNull();
		expect(canvases(map)).toBe(1);
		await vi.waitFor(() => expect(deckGroups(map)).toEqual([DECK_TOP]), WAIT);

		await screen.rerender({ interleaved: false });
		await settle();

		await picked(map, () => stack.overlay, WEST);
		expect(idOf(stack.overlay)).not.toBe(idOf(interleaved));
		expect(interleaved.getCanvas()).toBeNull();
		expect(canvases(map)).toBe(2);
		expect(deckGroups(map)).toEqual([]);
		expect(errors.messages()).toEqual([]);
	});
});

describe('<DeckOverlay> through style swaps', () => {
	it.each([false, true])(
		'still draws, and is still picked, after mapStyle changes (interleaved: %s)',
		async (interleaved) => {
			const stack = await mount({
				interleaved,
				layers: [dots('dots', [WEST])]
			});
			const { screen, map, errors, probe } = stack;
			await picked(map, () => stack.overlay, WEST);
			const first = idOf(stack.overlay);

			if (interleaved) await vi.waitFor(() => expect(deckGroups(map)).toEqual([DECK_TOP]), WAIT);

			await swapStyle(screen.rerender, probe, styleB);

			await vi.waitFor(
				() =>
					expect(order(map)).toEqual(
						interleaved ? ['base-b', 'lib-a', 'lib-b', DECK_TOP] : ['base-b', 'lib-a', 'lib-b']
					),
				WAIT
			);
			await drawnAfterMove(map, 'dots');
			await picked(map, () => stack.overlay, WEST);
			expect(idOf(stack.overlay)).toBe(first);
			expect(errors.messages()).toEqual([]);
		}
	);

	it.each([false, true])(
		'keeps deck layers placed against library layers through a swap, diffed or rebuilt (rebuilt: %s)',
		async (rebuilt) => {
			const uncaught = captureUncaughtErrors();
			const { screen, map, errors, probe } = await mount({
				interleaved: true,
				layers: [dots('under-b', [WEST], { beforeId: 'lib-b' }), dots('top', [EAST])]
			});
			await vi.waitFor(
				() => expect(order(map)).toEqual(['base', 'lib-a', deckBefore('lib-b'), 'lib-b', DECK_TOP]),
				WAIT
			);

			if (rebuilt) {
				const before = probe.epoch;
				map.setStyle(styleB, { diff: false });
				await vi.waitFor(() => expect(probe.epoch).toBeGreaterThan(before), WAIT);
				await settle();
			} else {
				await swapStyle(screen.rerender, probe, styleB);
			}

			await vi.waitFor(
				() =>
					expect(order(map)).toEqual(['base-b', 'lib-a', deckBefore('lib-b'), 'lib-b', DECK_TOP]),
				WAIT
			);
			await drawnAfterMove(map, 'under-b');
			await drawnAfterMove(map, 'top');
			expect(errors.messages()).toEqual([]);
			expect(uncaught.messages()).toEqual([]);
		}
	);
});

describe('<DeckOverlay> interleaved, among the layers of the library', () => {
	it.each(['before', 'after'] as const)(
		'puts a deck layer with beforeId right below that layer, and one without on top (overlay %s them in the markup)',
		async (placement) => {
			const { map, errors } = await mount({
				placement,
				interleaved: true,
				layers: [dots('under-a', [WEST], { beforeId: 'lib-a' }), dots('top', [EAST])]
			});

			await vi.waitFor(
				() => expect(order(map)).toEqual(['base', deckBefore('lib-a'), 'lib-a', 'lib-b', DECK_TOP]),
				WAIT
			);
			await drawnAfterMove(map, 'under-a');
			expect(errors.messages()).toEqual([]);
		}
	);

	it('keeps deck layers without beforeId above a library layer mounted later', async () => {
		const { screen, map, errors } = await mount({
			interleaved: true,
			layers: [dots('top', [EAST])]
		});
		await vi.waitFor(() => expect(order(map)).toEqual(['base', 'lib-a', 'lib-b', DECK_TOP]), WAIT);

		await screen.rerender({ late: true });

		await vi.waitFor(
			() => expect(order(map)).toEqual(['base', 'lib-a', 'lib-b', 'lib-c', DECK_TOP]),
			WAIT
		);
		expect(errors.messages()).toEqual([]);
	});

	it('draws a deck layer whose beforeId is missing on top, reports it once, and moves it below that layer once it is added', async () => {
		const { screen, map, errors, probe } = await mount({
			interleaved: true,
			layers: [dots('under-c', [WEST], { beforeId: 'lib-c' })]
		});
		const missing =
			'[maplibrex] Deck layer "under-c" has beforeId "lib-c", which is not in the style. ' +
			'It is drawn on top until "lib-c" is added.';

		await vi.waitFor(() => expect(order(map)).toEqual(['base', 'lib-a', 'lib-b', DECK_TOP]), WAIT);
		await drawnAfterMove(map, 'under-c');
		// A swap changes the style again and again, and the layer is reported once.
		await swapStyle(screen.rerender, probe, styleB);
		await vi.waitFor(
			() => expect(order(map)).toEqual(['base-b', 'lib-a', 'lib-b', DECK_TOP]),
			WAIT
		);
		expect(errors.messages()).toEqual([missing]);

		await screen.rerender({ late: true });

		await vi.waitFor(
			() => expect(order(map)).toEqual(['base-b', 'lib-a', 'lib-b', deckBefore('lib-c'), 'lib-c']),
			WAIT
		);
		await drawnAfterMove(map, 'under-c');
		expect(errors.messages()).toEqual([missing]);
	});

	it('reports a second interleaved overlay on the map, and the first one keeps drawing', async () => {
		const uncaught = captureUncaughtErrors();
		const stack = await mount({
			interleaved: true,
			layers: [dots('first', [WEST])]
		});
		const { screen, map, errors } = stack;
		await picked(map, () => stack.overlay, WEST);

		await screen.rerender({ second: { interleaved: true, layers: [dots('second', [EAST])] } });
		await settle();

		await vi.waitFor(
			() =>
				expect(errors.messages()).toEqual([
					'MapLibreOverlay supports one interleaved overlay per map'
				]),
			WAIT
		);
		expect(uncaught.messages()).toEqual([]);
		await vi.waitFor(() => expect(deckGroups(map)).toEqual([DECK_TOP]), WAIT);
		await drawnAfterMove(map, 'first');
		expect(draws.get('second') ?? 0).toBe(0);
	});
});
