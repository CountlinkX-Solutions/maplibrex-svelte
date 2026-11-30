import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddProtocolAction } from 'maplibre-gl';

const maplibre = vi.hoisted(() => ({ addProtocol: vi.fn(), removeProtocol: vi.fn() }));
vi.mock('maplibre-gl', () => maplibre);

const { claimProtocol } = await import('./protocols.js');

/**
 * The registration every component that registers a URL scheme goes
 * through: MapLibre keeps one handler per scheme for the whole page, so the
 * scheme is held for as long as any component claims it.
 */

const handler = (): AddProtocolAction => async () => ({ data: new ArrayBuffer(0) });

beforeEach(() => {
	maplibre.addProtocol.mockClear();
	maplibre.removeProtocol.mockClear();
});

describe('claimProtocol', () => {
	it('registers a scheme once for every claim with the same handler', () => {
		const load = handler();

		const first = claimProtocol('same', load);
		const second = claimProtocol('same', load);

		expect(maplibre.addProtocol).toHaveBeenCalledTimes(1);
		expect(maplibre.addProtocol).toHaveBeenCalledWith('same', load);

		first.release();
		second.release();
	});

	it('removes the scheme with the last release, not before', () => {
		const load = handler();
		const first = claimProtocol('kept', load);
		const second = claimProtocol('kept', load);

		first.release();
		expect(maplibre.removeProtocol).not.toHaveBeenCalled();

		second.release();
		expect(maplibre.removeProtocol).toHaveBeenCalledTimes(1);
		expect(maplibre.removeProtocol).toHaveBeenCalledWith('kept');
	});

	it('counts a claim released twice once', () => {
		const load = handler();
		const first = claimProtocol('twice', load);
		const second = claimProtocol('twice', load);

		first.release();
		first.release();
		expect(maplibre.removeProtocol).not.toHaveBeenCalled();

		second.release();
		expect(maplibre.removeProtocol).toHaveBeenCalledTimes(1);
	});

	it('registers the scheme again after the last release', () => {
		const before = handler();
		const after = handler();

		claimProtocol('again', before).release();
		const claim = claimProtocol('again', after);

		expect(maplibre.addProtocol).toHaveBeenCalledTimes(2);
		expect(maplibre.addProtocol).toHaveBeenLastCalledWith('again', after);

		claim.release();
	});

	it('keeps the handler registered first when a claim brings another, and reports that claim once', () => {
		const first = handler();
		const second = handler();
		const reports: Error[] = [];

		const held = claimProtocol('clash', first, (error) => reports.push(error));
		const waiting = claimProtocol('clash', second, (error) => reports.push(error));

		expect(maplibre.addProtocol).toHaveBeenCalledTimes(1);
		expect(maplibre.addProtocol).toHaveBeenCalledWith('clash', first);
		expect(reports).toHaveLength(1);
		expect(reports[0].message).toContain('"clash"');

		held.release();
		waiting.release();
		expect(reports).toHaveLength(1);
	});

	it('hands the scheme to a waiting handler once the last claim of the registered one goes', () => {
		const first = handler();
		const second = handler();

		const held = claimProtocol('handover', first);
		const alsoHeld = claimProtocol('handover', first);
		const waiting = claimProtocol('handover', second, () => {});

		held.release();
		expect(maplibre.addProtocol).toHaveBeenCalledTimes(1);

		alsoHeld.release();
		expect(maplibre.removeProtocol).not.toHaveBeenCalled();
		expect(maplibre.addProtocol).toHaveBeenCalledTimes(2);
		expect(maplibre.addProtocol).toHaveBeenLastCalledWith('handover', second);

		waiting.release();
		expect(maplibre.removeProtocol).toHaveBeenCalledTimes(1);
		expect(maplibre.removeProtocol).toHaveBeenCalledWith('handover');
	});

	it('leaves the registered handler alone when a waiting claim goes first', () => {
		const first = handler();
		const second = handler();

		const held = claimProtocol('waiting-goes', first);
		claimProtocol('waiting-goes', second, () => {}).release();

		expect(maplibre.addProtocol).toHaveBeenCalledTimes(1);
		expect(maplibre.removeProtocol).not.toHaveBeenCalled();

		held.release();
		expect(maplibre.removeProtocol).toHaveBeenCalledTimes(1);
	});

	it('keeps each scheme apart', () => {
		const load = handler();
		const one = claimProtocol('one', load);
		const two = claimProtocol('two', load);

		expect(maplibre.addProtocol).toHaveBeenCalledTimes(2);

		one.release();
		expect(maplibre.removeProtocol).toHaveBeenCalledWith('one');
		expect(maplibre.removeProtocol).not.toHaveBeenCalledWith('two');

		two.release();
	});
});
