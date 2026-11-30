import { beforeEach, describe, expect, it, vi } from 'vitest';

const maplibre = vi.hoisted(() => ({ addProtocol: vi.fn(), removeProtocol: vi.fn() }));
vi.mock('maplibre-gl', () => maplibre);

/**
 * A stand-in for maplibre-contour's `DemSource`: it records the options it
 * was created with, and names its schemes after a counter, as the real one
 * does after a set of prefixes it has used.
 */
const contour = vi.hoisted(() => {
	let count = 0;

	class FakeDemSource {
		readonly options: Record<string, unknown>;
		readonly sharedDemProtocolId: string;
		readonly contourProtocolId: string;
		readonly sharedDemProtocolUrl: string;
		readonly sharedDemProtocolV4 = async () => ({ data: new ArrayBuffer(0) });
		readonly contourProtocolV4 = async () => ({ data: new ArrayBuffer(0) });

		constructor(options: Record<string, unknown>) {
			count += 1;
			this.options = options;
			this.sharedDemProtocolId = `dem${count}-shared`;
			this.contourProtocolId = `dem${count}-contour`;
			this.sharedDemProtocolUrl = `${this.sharedDemProtocolId}://{z}/{x}/{y}`;
			created.push(this);
		}

		contourProtocolUrl = (options: object) =>
			`${this.contourProtocolId}://{z}/{x}/{y}?${JSON.stringify(options)}`;
	}

	const created: FakeDemSource[] = [];
	/** The prefix of the schemes of the next DEM source created. */
	const nextPrefix = () => `dem${count + 1}`;
	return { FakeDemSource, created, nextPrefix };
});
vi.mock('maplibre-contour', () => ({ default: { DemSource: contour.FakeDemSource } }));

const { absoluteTileUrl, claimDemSource } = await import('./shared.js');

/**
 * The DEM sources every `<ContourProtocol>` shares: one maplibre-contour
 * `DemSource` per set of DEM options, whose two schemes are registered with
 * MapLibre while anything claims it.
 */

const DEM = 'https://dem.test/{z}/{x}/{y}.png';

/** The schemes registered with MapLibre so far, in order. */
const registered = () => maplibre.addProtocol.mock.calls.map(([name]) => name);
const removed = () => maplibre.removeProtocol.mock.calls.map(([name]) => name);

beforeEach(() => {
	maplibre.addProtocol.mockClear();
	maplibre.removeProtocol.mockClear();
	contour.created.length = 0;
});

describe('claimDemSource', () => {
	it('creates one DEM source for claims with the same options, and registers its schemes once', () => {
		const first = claimDemSource({ url: DEM, maxzoom: 12, worker: false });
		const second = claimDemSource({ url: DEM, maxzoom: 12, worker: false });

		expect(contour.created).toHaveLength(1);
		const [source] = contour.created;
		expect(second.demUrl).toBe(first.demUrl);
		expect(first.demUrl).toBe(source.sharedDemProtocolUrl);
		expect(maplibre.addProtocol.mock.calls).toEqual([
			[source.sharedDemProtocolId, source.sharedDemProtocolV4],
			[source.contourProtocolId, source.contourProtocolV4]
		]);

		first.release();
		second.release();
	});

	it('passes the DEM options to maplibre-contour, with its defaults for the unset ones', () => {
		const claim = claimDemSource({
			url: DEM,
			maxzoom: 13,
			encoding: 'mapbox',
			worker: false,
			cacheSize: 20,
			timeoutMs: 5000,
			minzoom: 4,
			sparse: true
		});

		expect(contour.created[0].options).toEqual({
			url: DEM,
			maxzoom: 13,
			encoding: 'mapbox',
			worker: false,
			cacheSize: 20,
			timeoutMs: 5000,
			minzoom: 4,
			sparse: true
		});

		claim.release();
	});

	it('creates a DEM source for each set of options', () => {
		const claims = [
			claimDemSource({ url: DEM, maxzoom: 12, worker: false }),
			claimDemSource({ url: 'https://other.test/{z}/{x}/{y}.png', maxzoom: 12, worker: false }),
			claimDemSource({ url: DEM, maxzoom: 13, worker: false }),
			claimDemSource({ url: DEM, maxzoom: 12, worker: false, encoding: 'mapbox' })
		];

		expect(contour.created).toHaveLength(4);
		expect(new Set(claims.map((claim) => claim.demUrl)).size).toBe(4);

		for (const claim of claims) claim.release();
	});

	it('shares the DEM source of options left unset with that of their defaults', () => {
		const url = 'https://defaults.test/{z}/{x}/{y}.png';
		const unset = claimDemSource({ url, maxzoom: 12 });
		const defaults = claimDemSource({
			url,
			maxzoom: 12,
			encoding: 'terrarium',
			worker: true,
			minzoom: 0,
			sparse: false,
			cacheSize: 100,
			timeoutMs: 10_000
		});

		expect(contour.created).toHaveLength(1);
		expect(defaults.demUrl).toBe(unset.demUrl);

		unset.release();
		defaults.release();
	});

	it('removes both schemes with the last release, not before', () => {
		const first = claimDemSource({ url: DEM, maxzoom: 12, worker: false });
		const second = claimDemSource({ url: DEM, maxzoom: 12, worker: false });
		const [source] = contour.created;

		first.release();
		expect(removed()).toEqual([]);

		second.release();
		expect(removed().sort()).toEqual([source.sharedDemProtocolId, source.contourProtocolId].sort());
	});

	it('counts a claim released twice once', () => {
		const first = claimDemSource({ url: DEM, maxzoom: 12, worker: false });
		const second = claimDemSource({ url: DEM, maxzoom: 12, worker: false });

		first.release();
		first.release();
		expect(removed()).toEqual([]);

		second.release();
		expect(removed()).toHaveLength(2);
	});

	it('starts afresh after the last release of a DEM source read on the main thread', () => {
		const before = claimDemSource({ url: DEM, maxzoom: 12, worker: false });
		before.release();

		const after = claimDemSource({ url: DEM, maxzoom: 12, worker: false });

		expect(contour.created).toHaveLength(2);
		expect(after.demUrl).not.toBe(before.demUrl);
		expect(registered()).toHaveLength(4);

		after.release();
	});

	// maplibre-contour's worker keeps every DEM source it was told about, with
	// its cached tiles, for the life of the page: a new one would add a second.
	// A URL of its own: DEM sources read in the worker outlive the tests before.
	it('keeps the DEM source of a worker after the last release, and registers it again', () => {
		const url = 'https://kept.test/{z}/{x}/{y}.png';
		const before = claimDemSource({ url, maxzoom: 12 });
		before.release();
		expect(removed()).toHaveLength(2);

		const after = claimDemSource({ url, maxzoom: 12 });

		const [source] = contour.created;
		expect(contour.created).toHaveLength(1);
		expect(after.demUrl).toBe(before.demUrl);
		expect(registered()).toEqual([
			source.sharedDemProtocolId,
			source.contourProtocolId,
			source.sharedDemProtocolId,
			source.contourProtocolId
		]);

		after.release();
	});

	it('builds the contour URL from the options that are set', () => {
		const claim = claimDemSource({ url: DEM, maxzoom: 12, worker: false });
		const [source] = contour.created;

		const url = claim.contourUrl({
			thresholds: { 11: [200, 1000] },
			multiplier: undefined,
			contourLayer: 'contours',
			elevationKey: undefined
		});

		expect(url).toBe(
			source.contourProtocolUrl({ thresholds: { 11: [200, 1000] }, contourLayer: 'contours' })
		);

		claim.release();
	});

	it('reports a scheme of its DEM source that another handler holds', async () => {
		const { claimProtocol } = await import('../internal/protocols.js');
		const reports: Error[] = [];
		const taken = claimProtocol(`${contour.nextPrefix()}-contour`, async () => ({
			data: new ArrayBuffer(0)
		}));

		const claim = claimDemSource({ url: DEM, maxzoom: 12, worker: false }, (error) =>
			reports.push(error)
		);

		expect(reports).toHaveLength(1);
		expect(reports[0].message).toContain(`"${contour.created[0].contourProtocolId}"`);

		claim.release();
		taken.release();
	});
});

describe('absoluteTileUrl', () => {
	const base = 'https://site.test/app/page';

	it('resolves a relative URL against the page, keeping its placeholders', () => {
		expect(absoluteTileUrl('/dem/{z}/{x}/{y}.png', base)).toBe(
			'https://site.test/dem/{z}/{x}/{y}.png'
		);
		expect(absoluteTileUrl('dem/{z}/{x}/{y}.webp', base)).toBe(
			'https://site.test/app/dem/{z}/{x}/{y}.webp'
		);
	});

	it('leaves an absolute URL as it is', () => {
		expect(absoluteTileUrl(DEM, base)).toBe(DEM);
		expect(absoluteTileUrl('https://dem.test/tiles?z={z}&x={x}&y={y}', base)).toBe(
			'https://dem.test/tiles?z={z}&x={x}&y={y}'
		);
		expect(absoluteTileUrl('data:image/png;base64,AAAA', base)).toBe('data:image/png;base64,AAAA');
	});
});
