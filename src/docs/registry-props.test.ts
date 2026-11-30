import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readDeclaredProps, type DeclaredProps } from '../tests/fixtures/component-props.js';
import { COMPONENT_ENTRIES } from '../tests/fixtures/entries.js';
import { COMPONENTS, type ComponentDoc } from './registry.js';

/**
 * The reference in `registry.ts` is written by hand. This keeps its props in
 * step with the `Props` type of each component: every prop a component takes
 * is documented, every documented prop exists, a prop the type requires is
 * marked required, the two-way bindings are the props declared with
 * `$bindable()`, and the methods are the functions the component exports,
 * which `bind:this` reaches.
 *
 * A row may name several props, separated by commas, when one description
 * fits them all. A row whose name holds a placeholder in angle brackets stands for several
 * props: `on<event>` for the event props, `<property>-transition` for the
 * transitions, `<option>` for the rest of a MapLibre options type, `<any>`
 * for any name. It may cover only props the component takes from a type, the
 * shared event props or one of MapLibre's; a prop written in the component's
 * own script needs a row of its own.
 *
 * MapLibre's options and specifications change between releases, and the
 * reference describes the one the site is built with, which the lockfile
 * pins. The `peers` job in CI installs others, and skips this.
 */

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const locked = JSON.parse(read('../../package-lock.json')).packages['node_modules/maplibre-gl']
	.version as string;
const installed = JSON.parse(read('../../node_modules/maplibre-gl/package.json')).version as string;

/** Each exported component, from the main entry or an integration's, and its file. */
const exported = COMPONENT_ENTRIES.flatMap(({ index }) => {
	const entry = new URL(`../lib/${index}`, import.meta.url);

	return [
		...readFileSync(entry, 'utf8').matchAll(/export \{ default as (\w+) \} from '(.+\.svelte)'/g)
	].map(([, name, path]) => ({ name, file: fileURLToPath(new URL(path, entry)) }));
});

/** A documented name with a placeholder, as the props it stands for. */
function pattern(name: string): RegExp | undefined {
	if (!/<[^>]+>/.test(name)) return undefined;
	const parts = name.split(/<[^>]+>/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
	return new RegExp(`^${parts.join('.+')}$`);
}

function mismatches(doc: ComponentDoc, declared: DeclaredProps): string[] {
	const found: string[] = [];
	// One entry per name, for a row that names several.
	const rows = doc.props.flatMap((prop) =>
		prop.name.split(/,\s*/).map((name) => ({ ...prop, name }))
	);
	const named = rows.filter((prop) => !pattern(prop.name));
	const patterns = rows.flatMap((prop) => {
		const matcher = pattern(prop.name);
		return matcher ? [{ name: prop.name, matcher }] : [];
	});
	const actual = new Map(declared.props.map((prop) => [prop.name, prop]));
	const documented = new Set([...named.map((prop) => prop.name), ...(doc.bindings ?? [])]);

	const seen = new Set<string>();
	for (const { name } of rows) {
		if (seen.has(name)) found.push(`${name} is documented twice`);
		seen.add(name);
	}

	for (const name of documented) {
		if (!actual.has(name)) found.push(`${name} is documented, but is not a prop`);
	}

	for (const prop of declared.props) {
		if (documented.has(prop.name)) continue;
		const covered = !prop.own && patterns.some(({ matcher }) => matcher.test(prop.name));
		if (!covered) found.push(`${prop.name} is a prop, but is not documented`);
	}

	for (const { name, matcher } of patterns) {
		const covers = declared.props.some(
			(prop) => !prop.own && !documented.has(prop.name) && matcher.test(prop.name)
		);
		if (!covers && !declared.anyName) found.push(`${name} is documented, but stands for no prop`);
	}

	for (const prop of declared.props) {
		const row = named.find((entry) => entry.name === prop.name);
		if (!prop.optional && row && !row.required) {
			found.push(`${prop.name} is required, but not marked so`);
		}
	}

	const bindings = doc.bindings ?? [];
	for (const name of bindings) {
		if (!declared.bindable.includes(name))
			found.push(`bind:${name} is listed, but is not bindable`);
	}
	for (const name of declared.bindable) {
		if (!bindings.includes(name)) found.push(`bind:${name} is bindable, but is not listed`);
	}

	const methods = (doc.methods ?? []).map((method) => method.name);
	for (const name of methods) {
		if (!declared.exports.includes(name)) found.push(`${name}() is listed, but is not exported`);
	}
	for (const name of declared.exports) {
		if (!methods.includes(name)) found.push(`${name}() is exported, but is not listed`);
	}

	return found.map((message) => `${doc.name}: ${message}`);
}

describe.skipIf(installed !== locked)(
	`registry props against the component types (maplibre-gl ${locked}, from the lockfile)`,
	() => {
		let declared: Map<string, DeclaredProps>;

		beforeAll(() => {
			declared = readDeclaredProps(exported.map(({ file }) => file));
		}, 60_000);

		it('reads the props of every exported component, so a silent empty pass is impossible', () => {
			expect(exported.length).toBeGreaterThan(40);
			expect(declared.size).toBe(exported.length);

			const map = declared.get(exported.find(({ name }) => name === 'MapLibre')!.file)!;
			expect(map.props.map((prop) => prop.name)).toEqual(
				expect.arrayContaining(['mapStyle', 'center', 'onload', 'onerror'])
			);
			expect(map.bindable).toEqual(expect.arrayContaining(['center', 'map', 'status']));

			const events = declared.get(exported.find(({ name }) => name === 'FeatureEvents')!.file)!;
			expect(events.exports).toEqual(['query']);
			expect(map.exports).toEqual([]);
		});

		it('documents every prop of every component, and no prop it does not have', () => {
			const found = COMPONENTS.flatMap((doc) => {
				const entry = exported.find(({ name }) => name === doc.name);
				const props = entry && declared.get(entry.file);
				return props ? mismatches(doc, props) : [`${doc.name}: no exported component`];
			});

			expect(found).toEqual([]);
		});
	}
);
