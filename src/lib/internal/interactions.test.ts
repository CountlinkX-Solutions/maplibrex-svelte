import { describe, expect, it } from 'vitest';
import { INTERACTION_NAMES, handlerOptionsOf, planInteractionChanges } from './interactions.js';

describe('INTERACTION_NAMES', () => {
	it('covers every handler MapLibre exposes on the map', () => {
		expect([...INTERACTION_NAMES]).toEqual([
			'boxZoom',
			'cooperativeGestures',
			'doubleClickZoom',
			'dragPan',
			'dragRotate',
			'keyboard',
			'scrollZoom',
			'touchPitch',
			'touchZoomRotate'
		]);
	});
});

describe('handlerOptionsOf', () => {
	it('keeps the handler options given as objects, which are what enable takes', () => {
		expect(
			handlerOptionsOf({
				scrollZoom: { around: 'center' },
				dragPan: true,
				keyboard: false,
				zoom: 3
			})
		).toEqual({ scrollZoom: { around: 'center' } });
		expect(handlerOptionsOf(undefined)).toEqual({});
	});
});

describe('planInteractionChanges', () => {
	const none = { initial: {}, applied: {} };

	it('plans nothing when nothing is requested', () => {
		expect(planInteractionChanges({ scrollZoom: true }, undefined, none)).toEqual([]);
	});

	it('plans nothing when the request matches the current state', () => {
		expect(
			planInteractionChanges({ scrollZoom: true, dragPan: false }, { scrollZoom: true }, none)
		).toEqual([]);
	});

	it('plans a disable for a handler that is currently enabled', () => {
		expect(planInteractionChanges({ scrollZoom: true }, { scrollZoom: false }, none)).toEqual([
			{ name: 'scrollZoom', enabled: false }
		]);
	});

	it('turns a handler on with true and the options the map was created with', () => {
		const created = { scrollZoom: { around: 'center' } };

		expect(
			planInteractionChanges(
				{ scrollZoom: false, dragRotate: false },
				{ scrollZoom: true, dragRotate: true },
				{ initial: created, applied: created }
			)
		).toEqual([
			{ name: 'dragRotate', enabled: true, options: undefined, restart: false },
			{ name: 'scrollZoom', enabled: true, options: { around: 'center' }, restart: false }
		]);
	});

	it('turns a handler on with the options object it is given', () => {
		expect(
			planInteractionChanges({ dragPan: false }, { dragPan: { linearity: 0.5 } }, none)
		).toEqual([{ name: 'dragPan', enabled: true, options: { linearity: 0.5 }, restart: false }]);
	});

	it('restarts a handler that is on with other options', () => {
		expect(
			planInteractionChanges(
				{ scrollZoom: true, dragPan: true },
				{ scrollZoom: { around: 'center' }, dragPan: true },
				{ initial: {}, applied: { dragPan: { linearity: 0.5 } } }
			)
		).toEqual([
			{ name: 'dragPan', enabled: true, options: undefined, restart: true },
			{ name: 'scrollZoom', enabled: true, options: { around: 'center' }, restart: true }
		]);
	});

	it('plans nothing for a handler that is on with equal options', () => {
		expect(
			planInteractionChanges(
				{ scrollZoom: true },
				{ scrollZoom: { around: 'center' } },
				{ initial: {}, applied: { scrollZoom: { around: 'center' } } }
			)
		).toEqual([]);
	});

	it('ignores a requested handler whose current state is unknown', () => {
		expect(planInteractionChanges({}, { keyboard: false }, none)).toEqual([]);
	});

	it('skips a request of undefined, which means "leave it alone"', () => {
		expect(planInteractionChanges({ boxZoom: true }, { boxZoom: undefined }, none)).toEqual([]);
	});

	it('returns changes in a stable order regardless of request key order', () => {
		const current = { scrollZoom: true, dragPan: true };

		expect(
			planInteractionChanges(current, { scrollZoom: false, dragPan: false }, none).map(
				({ name }) => name
			)
		).toEqual(['dragPan', 'scrollZoom']);
	});
});
