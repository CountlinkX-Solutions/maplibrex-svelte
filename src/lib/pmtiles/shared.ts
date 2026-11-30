import { addProtocol, removeProtocol } from 'maplibre-gl';
import { Protocol } from 'pmtiles';

/**
 * The scheme `pmtiles` reads. Its handler parses `pmtiles://` URLs itself,
 * so the protocol cannot be registered under another name.
 */
export const PMTILES_SCHEME = 'pmtiles';

/** A hold on the shared protocol, given back once with `release`. */
export type PMTilesClaim = {
	/** The one `Protocol` every claim gets while any is held. */
	readonly protocol: Protocol;
	release(): void;
};

let shared: Protocol | undefined;
let claims = 0;

/**
 * MapLibre keeps protocols in one registry for every map on the page, so one
 * `Protocol` serves them all: the first claim creates it and registers the
 * scheme, later claims get the same one, and the last release removes the
 * scheme and drops the protocol with the archives and headers it holds. A
 * claim after that starts afresh.
 */
export function claimPMTiles(): PMTilesClaim {
	if (!shared) {
		shared = new Protocol();
		addProtocol(PMTILES_SCHEME, shared.tile);
	}
	claims += 1;

	const protocol = shared;
	let released = false;

	return {
		protocol,
		release() {
			if (released) return;
			released = true;
			claims -= 1;
			if (claims > 0) return;

			removeProtocol(PMTILES_SCHEME);
			shared = undefined;
		}
	};
}
