import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { getVersion, type Map as MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'svelte';
import MapPropsStack from './fixtures/MapPropsStack.svelte';
import { WAIT, captureUncaughtErrors, createMapErrorLog, settle } from './fixtures/lifecycle.js';
import { maplibreAtLeast } from '#lib/internal/fit.js';

/**
 * Issue #32: `interactions` takes a handler's options where MapLibre's
 * `enable` takes them, such as `dragRotate: { around: 'pointer' }` from
 * maplibre-gl 6.15, and `true` turns a handler on with the options the map
 * was created with, which MapLibre drops when it turns one back on.
 *
 * MapLibre keeps those options in fields it does not document, which these
 * specs read: `_aroundCenter` on the scroll zoom handler, `_inertiaOptions` on
 * the drag pan one, and `around` on the drag rotate one from 6.15.
 */

type StackProps = ComponentProps<typeof MapPropsStack>;

type Internals = {
	scrollZoom: { _aroundCenter: boolean };
	dragPan: { _inertiaOptions: unknown };
	dragRotate: { around?: string; movement?: string };
};

async function mount(props: Partial<StackProps> = {}) {
	let map: MapLibreMap | null = null;
	const errors = createMapErrorLog();
	const uncaught = captureUncaughtErrors();

	let current: StackProps = {
		initial: { center: [0, 0], zoom: 2 },
		...props,
		onerror: errors.onerror,
		onmapready: (instance) => (map = instance)
	};
	const screen = await render(MapPropsStack, current);
	await vi.waitFor(() => expect(map).not.toBeNull(), WAIT);
	await settle();

	const rerender = async (next: Partial<StackProps>) => {
		current = { ...current, ...next };
		await screen.rerender(current);
		await settle();
	};

	const instance = map as unknown as MapLibreMap;
	return { map: instance, internals: instance as unknown as Internals, rerender, errors, uncaught };
}

describe('interactions with handler options (#32)', () => {
	it('turns a handler back on with the options the map was created with', async () => {
		const { map, internals, rerender, uncaught } = await mount({
			options: { scrollZoom: { around: 'center' }, dragPan: { linearity: 0.1 } }
		});

		await rerender({ interactions: { scrollZoom: false, dragPan: false } });
		expect(map.scrollZoom.isEnabled()).toBe(false);

		await rerender({ interactions: { scrollZoom: true, dragPan: true } });

		expect(map.scrollZoom.isEnabled()).toBe(true);
		expect(internals.scrollZoom._aroundCenter).toBe(true);
		expect(internals.dragPan._inertiaOptions).toEqual({ linearity: 0.1 });
		expect(uncaught.messages()).toEqual([]);
	});

	it('enables a handler with the options object it is given', async () => {
		const { map, internals, rerender, uncaught } = await mount({
			interactions: { scrollZoom: false }
		});

		await rerender({
			interactions: { scrollZoom: { around: 'center' }, dragPan: { linearity: 0.5 } }
		});

		expect(map.scrollZoom.isEnabled()).toBe(true);
		expect(internals.scrollZoom._aroundCenter).toBe(true);
		expect(map.dragPan.isEnabled()).toBe(true);
		expect(internals.dragPan._inertiaOptions).toEqual({ linearity: 0.5 });
		expect(uncaught.messages()).toEqual([]);
	});

	it('applies new options to a handler that is on, and goes back to the created ones on true', async () => {
		const { internals, rerender } = await mount({
			options: { dragPan: { linearity: 0.1 } },
			interactions: { scrollZoom: { around: 'center' } }
		});
		expect(internals.scrollZoom._aroundCenter).toBe(true);

		await rerender({ interactions: { scrollZoom: true, dragPan: { linearity: 0.5 } } });
		expect(internals.scrollZoom._aroundCenter).toBe(false);
		expect(internals.dragPan._inertiaOptions).toEqual({ linearity: 0.5 });

		await rerender({ interactions: { scrollZoom: true, dragPan: true } });
		expect(internals.dragPan._inertiaOptions).toEqual({ linearity: 0.1 });
	});

	it('leaves a handler alone when equal options are passed again', async () => {
		const { map, rerender } = await mount({
			interactions: { scrollZoom: { around: 'center' }, dragPan: { linearity: 0.5 } }
		});
		const calls = [
			vi.spyOn(map.scrollZoom, 'enable'),
			vi.spyOn(map.scrollZoom, 'disable'),
			vi.spyOn(map.dragPan, 'enable'),
			vi.spyOn(map.dragPan, 'disable')
		];

		await rerender({
			interactions: { scrollZoom: { around: 'center' }, dragPan: { linearity: 0.5 } }
		});

		expect(calls.map((spy) => spy.mock.calls.length)).toEqual([0, 0, 0, 0]);
	});

	it.runIf(maplibreAtLeast(getVersion(), 6, 15))(
		'turns the map around the point under the pointer with dragRotate: { around: "pointer" }',
		async () => {
			const { map, internals, rerender, errors } = await mount();

			await rerender({ interactions: { dragRotate: { around: 'pointer' } } });
			expect(map.dragRotate.isEnabled()).toBe(true);
			expect(internals.dragRotate.around).toBe('pointer');

			await rerender({ interactions: { dragRotate: { around: 'center', movement: 'linear' } } });
			expect(internals.dragRotate).toMatchObject({ around: 'center', movement: 'linear' });
			expect(errors.messages()).toEqual([]);
		}
	);

	it.skipIf(maplibreAtLeast(getVersion(), 6, 15))(
		'reports dragRotate options before maplibre-gl 6.15 and turns the handler on without them',
		async () => {
			const { map, rerender, errors } = await mount({ interactions: { dragRotate: false } });

			// The types of maplibre-gl before 6.15 take a boolean only.
			await rerender({ interactions: { dragRotate: { around: 'pointer' } as never } });

			expect(map.dragRotate.isEnabled()).toBe(true);
			expect(errors.messages()).toEqual([expect.stringContaining('6.15')]);
		}
	);
});
