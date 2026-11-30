import { describe, expect, it } from 'vitest';
import {
	constraintsOf,
	planConstraintChanges,
	sameConstraint,
	type ConstraintKey,
	type ConstraintState
} from './constraints.js';

const WIDE = { maxZoom: 22, maxPitch: 60 };

function state(held: ConstraintState['held'], owned: ConstraintKey[] = []): ConstraintState {
	return { held, owned: new Set(owned) };
}

describe('constraintsOf', () => {
	it('keeps the limits that are given, and only those', () => {
		expect(
			constraintsOf({ minZoom: 2, maxZoom: undefined, maxPitch: null, renderWorldCopies: false })
		).toEqual({ minZoom: 2, renderWorldCopies: false });
		expect(constraintsOf(undefined)).toEqual({});
	});
});

describe('sameConstraint', () => {
	it('compares bounds by their corners, whatever their shape', () => {
		expect(
			sameConstraint(
				'maxBounds',
				[-10, -5, 10, 5],
				[
					[-10, -5],
					[10, 5]
				]
			)
		).toBe(true);
		expect(sameConstraint('maxBounds', [-10, -5, 10, 5], [-10, -5, 10, 6])).toBe(false);
		expect(sameConstraint('maxBounds', undefined, [-10, -5, 10, 5])).toBe(false);
	});

	it('compares the other limits as they are', () => {
		expect(sameConstraint('minZoom', 2, 2)).toBe(true);
		expect(sameConstraint('renderWorldCopies', true, false)).toBe(false);
	});
});

describe('planConstraintChanges', () => {
	it('plans nothing for limits the map already has', () => {
		expect(
			planConstraintChanges(
				state({ minZoom: 2, maxBounds: [-1, -1, 1, 1] }, ['minZoom']),
				{
					minZoom: 2,
					maxBounds: [
						[-1, -1],
						[1, 1]
					]
				},
				{},
				WIDE
			)
		).toEqual([]);
	});

	it('plans a call for each limit whose prop changed', () => {
		expect(
			planConstraintChanges(
				state({ minZoom: 2 }, ['minZoom']),
				{ minZoom: 3, maxPitch: 40 },
				{},
				WIDE
			)
		).toEqual([
			{ key: 'minZoom', value: 3 },
			{ key: 'maxPitch', value: 40 }
		]);
	});

	it('takes an unset limit back to what the map was created with, or to the default', () => {
		expect(
			planConstraintChanges(
				state({ minZoom: 5, maxZoom: 10 }, ['minZoom', 'maxZoom']),
				{},
				{ minZoom: 1 },
				WIDE
			)
		).toEqual([
			{ key: 'minZoom', value: 1 },
			{ key: 'maxZoom', value: undefined }
		]);
	});

	it('leaves alone a limit that no prop set', () => {
		expect(planConstraintChanges(state({ maxZoom: 8 }), {}, { maxZoom: 8 }, WIDE)).toEqual([]);
	});

	it('raises the maximum first when the new minimum is above the maximum in force', () => {
		expect(
			planConstraintChanges(
				state({ minZoom: 1, maxZoom: 4, minPitch: 0, maxPitch: 10 }, [
					'minZoom',
					'maxZoom',
					'minPitch',
					'maxPitch'
				]),
				{ minZoom: 6, maxZoom: 10, minPitch: 20, maxPitch: 50 },
				{},
				{ maxZoom: 4, maxPitch: 10 }
			).map(({ key }) => key)
		).toEqual(['maxZoom', 'minZoom', 'maxPitch', 'minPitch']);
	});

	it('lowers the minimum first otherwise', () => {
		expect(
			planConstraintChanges(
				state({ minZoom: 6, maxZoom: 10 }, ['minZoom', 'maxZoom']),
				{ minZoom: 0, maxZoom: 2 },
				{},
				{ maxZoom: 10, maxPitch: 60 }
			).map(({ key }) => key)
		).toEqual(['minZoom', 'maxZoom']);
	});
});
