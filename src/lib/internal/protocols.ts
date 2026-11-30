import { addProtocol, removeProtocol, type AddProtocolAction } from 'maplibre-gl';

/** A hold on a URL scheme, given back once with `release`. */
export type ProtocolClaim = { release(): void };

type Claim = { handler: AddProtocolAction };

/** The handler MapLibre has for a scheme, and every claim on it, oldest first. */
type Scheme = { registered: AddProtocolAction; claims: Claim[] };

const schemes = new Map<string, Scheme>();

/**
 * MapLibre keeps one handler per scheme for every map on the page, so every
 * component that registers one goes through here: the first claim registers
 * the scheme, the last release removes it, and the claims in between share
 * it. A claim that brings a different handler while another one is
 * registered waits: it is reported once, through `report`, and its handler
 * is registered once no claim holds the registered one any more.
 */
export function claimProtocol(
	name: string,
	handler: AddProtocolAction,
	report?: (error: Error) => void
): ProtocolClaim {
	const claim: Claim = { handler };
	const scheme = schemes.get(name);

	if (!scheme) {
		schemes.set(name, { registered: handler, claims: [claim] });
		addProtocol(name, handler);
	} else {
		scheme.claims.push(claim);
		if (scheme.registered !== handler) {
			report?.(
				new Error(
					`[maplibrex] The scheme "${name}" already has a different handler, which keeps serving it. ` +
						'This one is registered once every component holding that one has unmounted.'
				)
			);
		}
	}

	let released = false;

	return {
		release() {
			if (released) return;
			released = true;

			const current = schemes.get(name)!;
			current.claims.splice(current.claims.indexOf(claim), 1);

			if (current.claims.length === 0) {
				schemes.delete(name);
				removeProtocol(name);
			} else if (!current.claims.some((other) => other.handler === current.registered)) {
				current.registered = current.claims[0].handler;
				addProtocol(name, current.registered);
			}
		}
	};
}
