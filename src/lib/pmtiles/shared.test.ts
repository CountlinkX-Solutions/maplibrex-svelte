import { beforeEach, describe, expect, it, vi } from 'vitest';

const maplibre = vi.hoisted(() => ({ addProtocol: vi.fn(), removeProtocol: vi.fn() }));
vi.mock('maplibre-gl', () => maplibre);

const { claimPMTiles } = await import('./shared.js');

/**
 * The registration every `<PMTilesProtocol>` shares: one `pmtiles`
 * `Protocol`, registered with MapLibre while anything claims it.
 */

beforeEach(() => {
	maplibre.addProtocol.mockClear();
	maplibre.removeProtocol.mockClear();
});

describe('claimPMTiles', () => {
	it('registers the pmtiles scheme once, with the protocol it hands every claim', () => {
		const first = claimPMTiles();
		const second = claimPMTiles();

		expect(second.protocol).toBe(first.protocol);
		expect(maplibre.addProtocol).toHaveBeenCalledTimes(1);
		expect(maplibre.addProtocol).toHaveBeenCalledWith('pmtiles', first.protocol.tile);

		first.release();
		second.release();
	});

	it('removes the scheme with the last release, not before', () => {
		const first = claimPMTiles();
		const second = claimPMTiles();

		first.release();
		expect(maplibre.removeProtocol).not.toHaveBeenCalled();

		second.release();
		expect(maplibre.removeProtocol).toHaveBeenCalledTimes(1);
		expect(maplibre.removeProtocol).toHaveBeenCalledWith('pmtiles');
	});

	it('starts afresh after the last release, with a new protocol registered again', () => {
		const before = claimPMTiles();
		before.release();

		const after = claimPMTiles();

		expect(after.protocol).not.toBe(before.protocol);
		expect(maplibre.addProtocol).toHaveBeenCalledTimes(2);
		expect(maplibre.addProtocol).toHaveBeenLastCalledWith('pmtiles', after.protocol.tile);

		after.release();
	});

	it('counts a claim released twice once', () => {
		const first = claimPMTiles();
		const second = claimPMTiles();

		first.release();
		first.release();
		expect(maplibre.removeProtocol).not.toHaveBeenCalled();

		second.release();
		expect(maplibre.removeProtocol).toHaveBeenCalledTimes(1);
	});
});
