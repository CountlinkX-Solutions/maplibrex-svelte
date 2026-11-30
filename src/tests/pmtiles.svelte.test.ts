import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { Map as MapLibreMap } from 'maplibre-gl';
import type { RasterTileSource, StyleSpecification } from 'maplibre-gl';
import PMTilesStack from './fixtures/PMTilesStack.svelte';
import { ARCHIVE_MAX_ZOOM, memoryArchive, type MemoryArchive } from './fixtures/pmtiles-archive.js';
import { createMapErrorLog, WAIT } from './fixtures/lifecycle.js';

/**
 * `<PMTilesProtocol>` from `maplibrex-svelte/pmtiles` against a real map and
 * the real `pmtiles` package, reading archives built in memory and handed
 * over in `archives`. A source shows it was served by the maximum zoom it
 * read from the archive's header, and by the archive's count of tile reads.
 */

type StackProps = {
	placement: 'above' | 'around' | 'nested' | 'after' | 'below';
	url: string;
	archives?: MemoryArchive['archive'][];
	showContent?: boolean;
	inStyle?: boolean;
};

async function mount(props: StackProps) {
	let map: MapLibreMap | null = null;
	const errors = createMapErrorLog();

	const screen = await render(PMTilesStack, {
		...props,
		onerror: errors.onerror,
		onmapready: (instance: MapLibreMap) => {
			map = instance;
		}
	});
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);

	return { screen, map: map as unknown as MapLibreMap, errors };
}

/**
 * Waits for the source `sourceId` of `map` to hold the archive's maximum zoom,
 * which only its header has, and for a read of its tile beyond `readsBefore`.
 */
async function expectServed(
	map: MapLibreMap,
	archive: MemoryArchive,
	{ sourceId = 'archive', readsBefore = 0 } = {}
) {
	await vi.waitFor(() => {
		expect(map.getSource<RasterTileSource>(sourceId)?.maxzoom).toBe(ARCHIVE_MAX_ZOOM);
		expect(archive.tileReads).toBeGreaterThan(readsBefore);
	}, WAIT);
}

/** Adds a raster source reading `url`, and a layer that draws it, by hand. */
function addArchiveSource(map: MapLibreMap, sourceId: string, url: string) {
	map.addSource(sourceId, { type: 'raster', url });
	map.addLayer({ id: sourceId, type: 'raster', source: sourceId });
}

/** The first error `map` reports once a source reading `url` is added. */
function errorOnAdding(map: MapLibreMap, url: string, sourceId: string): Promise<unknown> {
	const failure = new Promise<unknown>((resolve) => {
		map.once('error', (event) => resolve(event.error));
	});
	addArchiveSource(map, sourceId, url);
	return failure;
}

/**
 * MapLibre keeps protocols in a global registry with no getter, so the
 * honest proof that the scheme is gone is a map that can no longer read it.
 */
async function expectSchemeGone(url: string) {
	const container = document.createElement('div');
	container.style.cssText = 'width: 200px; height: 200px';
	document.body.appendChild(container);

	const style: StyleSpecification = { version: 8, sources: {}, layers: [] };
	const map = new MapLibreMap({ container, style, center: [0, 0], zoom: 0 });
	await map.once('load');

	await expect(errorOnAdding(map, url, 'orphan')).resolves.toBeDefined();

	map.remove();
	container.remove();
}

describe('<PMTilesProtocol>', () => {
	it.each(['above', 'around', 'nested'] as const)(
		'serves a source from an archive it was given, placed %s',
		async (placement) => {
			const archive = memoryArchive(`placed-${placement}`);

			const { screen, map, errors } = await mount({
				placement,
				url: archive.url,
				archives: [archive.archive]
			});

			await expectServed(map, archive);
			expect(errors.messages()).toEqual([]);

			await screen.unmount();
		}
	);

	// MapLibre looks the scheme up once the style takes the source, which for
	// these is after the map has loaded: the scheme must exist by then.
	it.each(['around', 'below'] as const)(
		'serves a source the style names itself, placed %s',
		async (placement) => {
			const archive = memoryArchive(`styled-${placement}`);

			const { screen, map, errors } = await mount({
				placement,
				url: archive.url,
				archives: [archive.archive],
				inStyle: true
			});

			await expectServed(map, archive);
			expect(errors.messages()).toEqual([]);

			await screen.unmount();
		}
	);

	// The source adds itself to the loaded style in its own effect, which runs
	// before the effects of a component after it in the markup or around it.
	it.each(['nested', 'after'] as const)(
		'serves a source mounted in the same update once the map has loaded, placed %s',
		async (placement) => {
			const archive = memoryArchive(`late-${placement}`);

			const { screen, map, errors } = await mount({
				placement,
				url: archive.url,
				archives: [archive.archive],
				showContent: false
			});
			await screen.rerender({ showContent: true });

			await expectServed(map, archive);
			expect(errors.messages()).toEqual([]);

			await screen.unmount();
		}
	);

	it('hands every instance one protocol, so a map reads an archive another one was given', async () => {
		const archive = memoryArchive('shared');

		const first = await mount({
			placement: 'above',
			url: archive.url,
			archives: [archive.archive]
		});
		await expectServed(first.map, archive);
		const reads = archive.tileReads;
		const second = await mount({ placement: 'around', url: archive.url });

		await expectServed(second.map, archive, { readsBefore: reads });
		expect(second.errors.messages()).toEqual([]);

		await first.screen.unmount();
		await second.screen.unmount();
	});

	it('keeps the scheme while one instance is mounted, and removes it with the last', async () => {
		const one = memoryArchive('kept-one');
		const two = memoryArchive('kept-two');

		const first = await mount({ placement: 'above', url: one.url, archives: [one.archive] });
		const second = await mount({ placement: 'above', url: two.url, archives: [two.archive] });
		await expectServed(second.map, two);

		await first.screen.unmount();
		const reads = two.tileReads;
		addArchiveSource(second.map, 'later', two.url);

		await expectServed(second.map, two, { sourceId: 'later', readsBefore: reads });
		expect(second.errors.messages()).toEqual([]);

		await second.screen.unmount();
		await expectSchemeGone(two.url);
	});

	it('registers anew on a later mount, without the archives given before', async () => {
		// Named as a URL that fails at once, which pmtiles fetches once the
		// archive it was given is gone, rather than a path on the test server.
		const before = memoryArchive('about:before');
		const after = memoryArchive('after');

		const first = await mount({ placement: 'above', url: before.url, archives: [before.archive] });
		await expectServed(first.map, before);
		await first.screen.unmount();

		const again = await mount({ placement: 'nested', url: after.url, archives: [after.archive] });
		await expectServed(again.map, after);

		const reads = before.tileReads;
		await expect(errorOnAdding(again.map, before.url, 'stale')).resolves.toBeDefined();
		expect(before.tileReads).toBe(reads);

		await again.screen.unmount();
	});

	it('adds the archives of a new list', async () => {
		const one = memoryArchive('listed-one');
		const two = memoryArchive('listed-two');

		const { screen, map, errors } = await mount({
			placement: 'above',
			url: one.url,
			archives: [one.archive]
		});
		await expectServed(map, one);

		await screen.rerender({ archives: [one.archive, two.archive] });
		addArchiveSource(map, 'added', two.url);

		await expectServed(map, two, { sourceId: 'added' });
		expect(errors.messages()).toEqual([]);

		await screen.unmount();
	});
});
