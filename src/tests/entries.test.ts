import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { INTEGRATIONS } from './fixtures/entries.js';

/**
 * The integrations are optional: each lives in an entry of its own, needs a
 * library the app installs only if it uses that entry, and the main entry
 * never reaches it. This reads the package manifest and follows the imports
 * from each entry, first in the sources and then in the package
 * `svelte-package` builds from them, which is what an app's bundler follows.
 * Type-only imports count in the sources: the declarations keep them.
 */

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const LIB = join(ROOT, 'src', 'lib');

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

/** The exports that are not integrations. */
const OWN_EXPORTS = ['.', './vite', './vite/client', './package.json'];

const relativeToRoot = (file: string) => relative(ROOT, file);

/** The module specifiers a file imports, statically or dynamically. */
function specifiers(file: string): string[] {
	const text = readFileSync(file, 'utf8');
	const code = file.endsWith('.svelte')
		? [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(([, body]) => body).join('\n')
		: text;

	return ts.preProcessFile(code, true, true).importedFiles.map(({ fileName }) => fileName);
}

/** The file a relative specifier names, the way TypeScript and Vite find it. */
function resolveRelative(from: string, specifier: string): string {
	const base = resolve(dirname(from), specifier);
	const candidates = [
		base,
		base.replace(/\.js$/, '.ts'),
		`${base}.ts`,
		`${base}.js`,
		join(base, 'index.ts'),
		join(base, 'index.js')
	];
	const found = candidates.find((path) => existsSync(path) && statSync(path).isFile());
	if (!found) throw new Error(`${relativeToRoot(from)} imports ${specifier}, which is no file`);
	return found;
}

/** The package a bare specifier names: `pmtiles`, `@deck.gl/core`. */
function packageOf(specifier: string): string {
	const parts = specifier.split('/');
	return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

/** Every file an entry reaches through relative imports, and every package. */
function importGraph(entry: string): { files: string[]; packages: string[] } {
	const files = new Set<string>();
	const packages = new Set<string>();
	const pending = [entry];

	while (pending.length > 0) {
		const file = pending.pop()!;
		if (files.has(file)) continue;
		files.add(file);

		for (const specifier of specifiers(file)) {
			if (specifier.startsWith('.')) pending.push(resolveRelative(file, specifier));
			else packages.add(packageOf(specifier));
		}
	}

	return { files: [...files], packages: [...packages] };
}

/** What a graph reaches of each integration: files of its folder, or its peers. */
function integrationsReached(graph: { files: string[]; packages: string[] }, root: string) {
	return INTEGRATIONS.flatMap(({ name, peers }) => [
		...graph.files
			.filter((file) => file.startsWith(join(root, name) + sep))
			.map((file) => `${name}: ${relative(root, file)}`),
		...graph.packages.filter((used) => peers.includes(used)).map((used) => `${name}: ${used}`)
	]);
}

describe('the package manifest', () => {
	it('exports each integration from its own path, and nothing else beside its own entries', () => {
		const integrations = Object.keys(pkg.exports).filter((path) => !OWN_EXPORTS.includes(path));

		expect(integrations.sort()).toEqual(INTEGRATIONS.map(({ name }) => `./${name}`).sort());

		for (const { name } of INTEGRATIONS) {
			expect(pkg.exports[`./${name}`]).toEqual({
				types: `./dist/${name}/index.d.ts`,
				svelte: `./dist/${name}/index.js`,
				default: `./dist/${name}/index.js`
			});
			expect(existsSync(join(LIB, name, 'index.ts'))).toBe(true);
		}
	});

	it('makes the library of each integration an optional peer, installed for development', () => {
		const peers = INTEGRATIONS.flatMap(({ peers }) => peers);
		expect(peers.length).toBeGreaterThan(0);

		for (const peer of peers) {
			expect(pkg.peerDependencies[peer], peer).toBeDefined();
			expect(pkg.peerDependenciesMeta[peer], peer).toEqual({ optional: true });
			expect(pkg.devDependencies[peer], peer).toBeDefined();
			expect(pkg.dependencies?.[peer], peer).toBeUndefined();
		}
	});
});

describe('the import graph of the sources', () => {
	it('keeps the main entry clear of every integration', () => {
		const graph = importGraph(join(LIB, 'index.ts'));

		// Proof the walk followed the imports, so a silent empty pass is impossible.
		expect(graph.files.length).toBeGreaterThan(40);
		expect(graph.packages).toEqual(expect.arrayContaining(['maplibre-gl', 'svelte']));

		expect(integrationsReached(graph, LIB)).toEqual([]);
	});

	it('reaches the library of each integration from its own entry', () => {
		for (const { name, peers } of INTEGRATIONS) {
			const graph = importGraph(join(LIB, name, 'index.ts'));

			expect(graph.packages, name).toEqual(expect.arrayContaining([...peers]));
		}
	});
});

describe('the import graph of the built package', () => {
	let folder = '';
	let out = '';

	beforeAll(() => {
		folder = mkdtempSync(join(tmpdir(), 'maplibrex-package-'));
		out = join(folder, 'package');
		const bin = join(ROOT, 'node_modules', '@sveltejs', 'package', 'svelte-package.js');

		// Run from a folder with an empty config, so that svelte-package does not
		// load vite.config.ts: SvelteKit fails to load on the Svelte release the
		// peers job installs as the floor. The library sets no preprocessor, so
		// the output is the same. Without declarations, which the graph does
		// not need and take most of the time.
		writeFileSync(join(folder, 'svelte.config.js'), 'export default {};\n');
		execFileSync(process.execPath, [bin, '--input', LIB, '--output', out, '--no-types'], {
			cwd: folder,
			stdio: 'pipe'
		});
	}, 60_000);

	afterAll(() => {
		if (folder) rmSync(folder, { recursive: true, force: true });
	});

	it('keeps the main entry clear of every integration', () => {
		const graph = importGraph(join(out, 'index.js'));

		expect(graph.files.length).toBeGreaterThan(40);
		expect(graph.packages).toEqual(expect.arrayContaining(['maplibre-gl', 'svelte']));

		expect(integrationsReached(graph, out)).toEqual([]);
	});

	it('builds each integration where its export points, reaching its library', () => {
		for (const { name, peers } of INTEGRATIONS) {
			const entry = join(out, name, 'index.js');
			expect(existsSync(entry), entry).toBe(true);

			expect(importGraph(entry).packages, name).toEqual(expect.arrayContaining([...peers]));
		}
	});
});
