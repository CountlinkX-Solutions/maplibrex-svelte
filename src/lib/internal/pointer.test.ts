import { describe, expect, it } from 'vitest';
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { createPointerHub, type PointerListener } from './pointer.js';

/**
 * Issue #89: the hub works out once which layers a kind of pointer event is
 * queried for, and keeps that plan until a listener or a hover layer comes,
 * changes or goes, including the plan that nobody takes the event.
 *
 * A plan reads `clicks` or `moves` of every listener, so a listener whose
 * field counts its reads counts the plannings. Run against a stand-in for the
 * map that only takes listeners, as the hub needs nothing else to plan.
 */

type Handler = (event: MapMouseEvent) => void;

/** The parts of a map the hub listens to, with a way to fire its events. */
function fakeMap() {
	const handlers = new Map<string, Set<Handler>>();
	const container = new EventTarget() as EventTarget & { contains(node: unknown): boolean };
	container.contains = () => false;

	const map = {
		on(type: string, handler: Handler) {
			let set = handlers.get(type);
			if (!set) handlers.set(type, (set = new Set()));
			set.add(handler);
			return { unsubscribe: () => set.delete(handler) };
		},
		getCanvasContainer: () => container,
		getCanvas: () => ({ style: { cursor: '' } }),
		getLayer: () => ({}),
		queryRenderedFeatures: () => []
	};

	return {
		map: map as unknown as MapLibreMap,
		fire(type: 'click' | 'mousemove') {
			const event = { type, point: { x: 0, y: 0 } } as unknown as MapMouseEvent;
			for (const handler of handlers.get(type) ?? []) handler(event);
		}
	};
}

/** A listener that takes the events in `takes`, counting how often each field is read. */
function countingListener(takes: { clicks: boolean; moves: boolean }) {
	const reads = { clicks: 0, moves: 0 };
	const listener: PointerListener = {
		layers: ['layer'],
		get clicks() {
			reads.clicks += 1;
			return takes.clicks;
		},
		get moves() {
			reads.moves += 1;
			return takes.moves;
		},
		click() {},
		move() {}
	};
	return { listener, reads };
}

function startHub() {
	const hub = createPointerHub({
		registry: { addDependent: () => ({ unregister() {}, update() {} }) as never },
		report: () => {}
	});
	const { map, fire } = fakeMap();
	hub.start(map);
	return { hub, fire };
}

describe('the pointer hub plans each kind of event once (#89)', () => {
	it('plans clicks once while nobody takes them', () => {
		const { hub, fire } = startHub();
		const { listener, reads } = countingListener({ clicks: false, moves: true });
		hub.add(listener);

		fire('click');
		fire('click');
		fire('click');

		expect(reads.clicks).toBe(1);
		hub.stop();
	});

	it('plans pointer moves once while nobody takes them', () => {
		const { hub, fire } = startHub();
		const { listener, reads } = countingListener({ clicks: true, moves: false });
		hub.add(listener);

		fire('mousemove');
		fire('mousemove');
		fire('mousemove');

		expect(reads.moves).toBe(1);
		hub.stop();
	});

	it('plans again after a listener changes, then keeps that plan', () => {
		const { hub, fire } = startHub();
		const { listener, reads } = countingListener({ clicks: false, moves: true });
		const registration = hub.add(listener);

		fire('click');
		registration.update();
		fire('click');
		fire('click');

		expect(reads.clicks).toBe(2);
		hub.stop();
	});

	it('plans again when another listener comes', () => {
		const { hub, fire } = startHub();
		const first = countingListener({ clicks: false, moves: true });
		hub.add(first.listener);

		fire('click');
		const second = countingListener({ clicks: true, moves: false });
		hub.add(second.listener);
		fire('click');
		fire('click');

		// Two plans, before the second listener came and after, and the two
		// clicks handed out since, each asking every listener whether it takes them.
		expect(first.reads.clicks).toBe(4);
		hub.stop();
	});
});
