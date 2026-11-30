import { Protocol } from 'pmtiles';
import { claimProtocol, type ProtocolClaim } from '../internal/protocols.js';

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

let shared: { protocol: Protocol; scheme: ProtocolClaim } | undefined;
let claims = 0;

/**
 * MapLibre keeps protocols in one registry for every map on the page, so one
 * `Protocol` serves them all: the first claim creates it and registers the
 * scheme, later claims get the same one, and the last release removes the
 * scheme and drops the protocol with the archives and headers it holds. A
 * claim after that starts afresh. A `<Protocol>` with another handler for
 * the scheme is reported through `report`, by whichever of the two comes
 * second.
 */
export function claimPMTiles(report?: (error: Error) => void): PMTilesClaim {
	if (!shared) {
		const protocol = new Protocol();
		shared = { protocol, scheme: claimProtocol(PMTILES_SCHEME, protocol.tile, report) };
	}
	claims += 1;

	const current = shared;
	let released = false;

	return {
		protocol: current.protocol,
		release() {
			if (released) return;
			released = true;
			claims -= 1;
			if (claims > 0) return;

			current.scheme.release();
			shared = undefined;
		}
	};
}
