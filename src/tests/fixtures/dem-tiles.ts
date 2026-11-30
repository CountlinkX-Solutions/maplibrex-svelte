import { onTestFinished, vi } from 'vitest';

/**
 * DEM tiles generated in the browser, for maplibre-contour to read without
 * touching the network: every tile is the same ramp, rising from 0 m at its
 * left edge to {@link RAMP_TOP} at its right edge.
 */

export type DemEncoding = 'terrarium' | 'mapbox';

/** The elevation, in metres, at the right edge of every tile. */
export const RAMP_TOP = 1000;

/** The width and height of every tile, as MapLibre's raster-dem default. */
export const DEM_TILE_SIZE = 512;

/** The colour channels that store `elevation` in `encoding`. */
function encode(elevation: number, encoding: DemEncoding): [number, number, number] {
	if (encoding === 'terrarium') {
		// height = (R * 256 + G + B / 256) - 32768
		const value = elevation + 32768;
		return [Math.floor(value / 256), Math.floor(value) % 256, Math.floor((value % 1) * 256)];
	}
	// Mapbox Terrain-RGB: height = -10000 + (R * 65536 + G * 256 + B) * 0.1
	const value = Math.round((elevation + 10000) * 10);
	return [Math.floor(value / 65536) % 256, Math.floor(value / 256) % 256, value % 256];
}

const tiles = new Map<DemEncoding, Promise<Blob>>();

/** The PNG of the ramp tile in `encoding`. */
export function rampTile(encoding: DemEncoding = 'terrarium'): Promise<Blob> {
	let tile = tiles.get(encoding);
	if (!tile) {
		tile = (async () => {
			const canvas = new OffscreenCanvas(DEM_TILE_SIZE, DEM_TILE_SIZE);
			const context = canvas.getContext('2d');
			if (!context) throw new Error('No 2D canvas to draw the DEM tile with.');

			const image = context.createImageData(DEM_TILE_SIZE, DEM_TILE_SIZE);
			for (let x = 0; x < DEM_TILE_SIZE; x += 1) {
				const [r, g, b] = encode((x / (DEM_TILE_SIZE - 1)) * RAMP_TOP, encoding);
				for (let y = 0; y < DEM_TILE_SIZE; y += 1) {
					image.data.set([r, g, b, 255], (y * DEM_TILE_SIZE + x) * 4);
				}
			}
			context.putImageData(image, 0, 0);
			return canvas.convertToBlob({ type: 'image/png' });
		})();
		tiles.set(encoding, tile);
	}
	return tile;
}

/** The ramp tile as a `data:` URL, which a worker can fetch too. */
export async function rampTileDataUrl(encoding: DemEncoding = 'terrarium'): Promise<string> {
	const blob = await rampTile(encoding);
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(blob);
	});
}

type Host = {
	encoding: DemEncoding;
	missingAbove: number | undefined;
	requests: string[];
	/** Settles once the test lets the answers go, while they are held. */
	held: Promise<void> | undefined;
};

const hosts = new Map<string, Host>();

/**
 * Serves the ramp tile for every `https://<host>/{z}/{x}/{y}.png` until the
 * test finishes, through a stub of `fetch` on the page: what maplibre-contour
 * calls when its `worker` is off. Above `missingAbove`, a tile is answered
 * with a 404, as a sparse tileset does. With `held`, every request waits to
 * be answered until `release()` is called, so a test can act while tiles
 * load. Returns the URL template, every URL requested, in order, as it is
 * requested, and `release`.
 */
export function serveDemTiles({
	host = 'dem.test',
	encoding = 'terrarium',
	missingAbove,
	held = false
}: { host?: string; encoding?: DemEncoding; missingAbove?: number; held?: boolean } = {}) {
	if (hosts.size === 0) {
		const original = globalThis.fetch;
		const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
			const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
			const match = /^https:\/\/([^/]+)\/(\d+)\/(\d+)\/(\d+)\.png$/.exec(url);
			const served = match ? hosts.get(match[1]) : undefined;
			if (!match || !served) return original(input, init);

			served.requests.push(url);
			await served.held;
			if (served.missingAbove !== undefined && Number(match[2]) > served.missingAbove) {
				return new Response(null, { status: 404 });
			}
			return new Response(await rampTile(served.encoding), {
				status: 200,
				headers: { 'Content-Type': 'image/png' }
			});
		});
		onTestFinished(() => {
			spy.mockRestore();
			hosts.clear();
		});
	}

	let release = () => {};
	const served: Host = {
		encoding,
		missingAbove,
		requests: [],
		held: held ? new Promise<void>((resolve) => (release = resolve)) : undefined
	};
	hosts.set(host, served);

	return { url: `https://${host}/{z}/{x}/{y}.png`, requests: served.requests, release };
}
