import { PMTiles, type Source } from 'pmtiles';

/**
 * PMTiles archives built in memory, so the specs read real archives through
 * the real `pmtiles` package without touching the network.
 */

/** The highest zoom of every archive here, which MapLibre reads from its header. */
export const ARCHIVE_MAX_ZOOM = 5;

/** A transparent PNG of one pixel: the one tile of every archive here. */
const TILE = Uint8Array.from(
	atob(
		'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
	),
	(character) => character.charCodeAt(0)
);

const HEADER_LENGTH = 127;

function varint(value: number): number[] {
	const bytes: number[] = [];
	while (value > 0x7f) {
		bytes.push((value & 0x7f) | 0x80);
		value >>>= 7;
	}
	bytes.push(value);
	return bytes;
}

/**
 * An archive of PMTiles spec version 3 with raster tiles from zoom 0 to
 * {@link ARCHIVE_MAX_ZOOM}, of which only 0/0/0 exists, uncompressed. `key`
 * is the name pmtiles gives it, so a source reads it as `url`,
 * `pmtiles://<key>`. `tileReads` counts the reads of its tile data.
 */
export function memoryArchive(key: string) {
	// One entry: tile id 0, a run of 1, the tile's length, offset 0 written as 0 + 1.
	const directory = Uint8Array.from([1, 0, 1, ...varint(TILE.length), 1]);
	const metadata = new TextEncoder().encode('{}');

	const directoryOffset = HEADER_LENGTH;
	const metadataOffset = directoryOffset + directory.length;
	const tileOffset = metadataOffset + metadata.length;

	const bytes = new Uint8Array(tileOffset + TILE.length);
	const view = new DataView(bytes.buffer);
	const uint64 = (at: number, value: number) => {
		view.setUint32(at, value, true);
		view.setUint32(at + 4, 0, true);
	};
	const degrees = (at: number, value: number) => view.setInt32(at, Math.round(value * 1e7), true);

	bytes.set(new TextEncoder().encode('PMTiles'), 0);
	view.setUint8(7, 3);
	uint64(8, directoryOffset);
	uint64(16, directory.length);
	uint64(24, metadataOffset);
	uint64(32, metadata.length);
	// No leaf directories.
	uint64(40, tileOffset);
	uint64(48, 0);
	uint64(56, tileOffset);
	uint64(64, TILE.length);
	// Addressed tiles, tile entries, tile contents.
	uint64(72, 1);
	uint64(80, 1);
	uint64(88, 1);
	view.setUint8(96, 1); // clustered
	view.setUint8(97, 1); // directories and metadata uncompressed
	view.setUint8(98, 1); // tiles uncompressed
	view.setUint8(99, 2); // PNG tiles
	view.setUint8(100, 0);
	view.setUint8(101, ARCHIVE_MAX_ZOOM);
	degrees(102, -180);
	degrees(106, -85);
	degrees(110, 180);
	degrees(114, 85);
	view.setUint8(118, 0);
	degrees(119, 0);
	degrees(123, 0);

	bytes.set(directory, directoryOffset);
	bytes.set(metadata, metadataOffset);
	bytes.set(TILE, tileOffset);

	let tileReads = 0;

	const source: Source = {
		getKey: () => key,
		async getBytes(offset: number, length: number) {
			if (offset === tileOffset) tileReads += 1;
			return { data: bytes.slice(offset, offset + length).buffer };
		}
	};

	return {
		archive: new PMTiles(source),
		url: `pmtiles://${key}`,
		get tileReads() {
			return tileReads;
		}
	};
}

export type MemoryArchive = ReturnType<typeof memoryArchive>;
