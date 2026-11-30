import { describe, expect, it } from 'vitest';
import { boundsKey, maplibreAtLeast } from './fit.js';

describe('boundsKey', () => {
	it('is the same for the same corners in every shape MapLibre accepts', () => {
		const key = boundsKey([
			[10, 20],
			[30, 40]
		]);

		expect(key).not.toBeNull();
		expect(boundsKey([10, 20, 30, 40])).toBe(key);
		expect(
			boundsKey([
				{ lng: 10, lat: 20 },
				{ lon: 30, lat: 40 }
			])
		).toBe(key);
		// What LngLatBounds offers, without loading MapLibre in Node.
		const instance = {
			toArray: () => [
				[10, 20],
				[30, 40]
			]
		};
		expect(boundsKey(instance as never)).toBe(key);
	});

	it('differs when a corner moves', () => {
		expect(boundsKey([10, 20, 30, 40])).not.toBe(boundsKey([10, 20, 30, 41]));
	});

	it('is null for no bounds', () => {
		expect(boundsKey(undefined)).toBeNull();
	});
});

describe('maplibreAtLeast', () => {
	it('compares the major and minor release', () => {
		expect(maplibreAtLeast('6.12.0', 6, 12)).toBe(true);
		expect(maplibreAtLeast('6.19.2', 6, 12)).toBe(true);
		expect(maplibreAtLeast('7.0.0', 6, 12)).toBe(true);
		expect(maplibreAtLeast('6.11.9', 6, 12)).toBe(false);
		expect(maplibreAtLeast('6.10.0', 6, 12)).toBe(false);
		expect(maplibreAtLeast('5.20.0', 6, 12)).toBe(false);
	});

	it('reads a prerelease as its release', () => {
		expect(maplibreAtLeast('6.12.0-pre.1', 6, 12)).toBe(true);
	});
});
