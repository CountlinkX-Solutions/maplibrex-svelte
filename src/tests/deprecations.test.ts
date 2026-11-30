import { beforeAll, describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * Issue #86: what the package entry exports as deprecated, read the way an
 * editor reads it, from the `@deprecated` tags the TypeScript checker finds
 * on each export. Deprecated exports stay exported until they are removed,
 * before 1.0, and nothing else is deprecated with them.
 */

const entry = fileURLToPath(new URL('../lib/index.ts', import.meta.url));

const OPTIONS: ts.CompilerOptions = {
	target: ts.ScriptTarget.ES2022,
	module: ts.ModuleKind.ESNext,
	moduleResolution: ts.ModuleResolutionKind.Bundler,
	lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
	types: [],
	strict: true,
	skipLibCheck: true,
	noEmit: true
};

let checker: ts.TypeChecker;
let exports: Map<string, ts.Symbol>;

/** The declaration an export names, through the `export { … } from` alias. */
function declared(name: string): ts.Symbol {
	const symbol = exports.get(name);
	if (!symbol) throw new Error(`${name} is not exported from the package entry`);
	return symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
}

function member(type: string, name: string): ts.Symbol {
	const property = checker.getDeclaredTypeOfSymbol(declared(type)).getProperty(name);
	if (!property) throw new Error(`${type} has no ${name}`);
	return property;
}

/**
 * The text of the symbol's `@deprecated` tag on one line, or `undefined`
 * without one.
 */
function deprecation(symbol: ts.Symbol): string | undefined {
	const tag = symbol.getJsDocTags(checker).find(({ name }) => name === 'deprecated');
	return tag && (ts.displayPartsToString(tag.text).replace(/\s+/g, ' ') || '(no reason given)');
}

beforeAll(() => {
	const program = ts.createProgram([entry], OPTIONS);
	checker = program.getTypeChecker();
	const module = checker.getSymbolAtLocation(program.getSourceFile(entry)!)!;
	exports = new Map(checker.getExportsOfModule(module).map((symbol) => [symbol.name, symbol]));
}, 60_000);

describe('deprecated exports (#86)', () => {
	it('reads the exports of the package entry, so a silent empty pass is impossible', () => {
		expect(exports.size).toBeGreaterThan(40);
		expect(deprecation(declared('getMapContext'))).toBeUndefined();
	});

	it.each(['setMapContext', 'setSourceContext', 'setMarkerContext'])(
		'marks %s deprecated, with a reason and its removal before 1.0',
		(name) => {
			const text = deprecation(declared(name));

			expect(text).toBeDefined();
			expect(text).toMatch(/\S.*removed before 1\.0/);
		}
	);

	it('marks SourceContext.epoch deprecated, with a reason and its removal before 1.0', () => {
		expect(deprecation(member('SourceContext', 'epoch'))).toMatch(/\S.*removed before 1\.0/);
	});

	it('deprecates nothing else of the contexts', () => {
		const kept = [
			...['getMapContext', 'getSourceContext', 'getMarkerContext'].map(
				(name) => [name, declared(name)] as const
			),
			...['map', 'ready', 'styleEpoch'].map(
				(name) => [`MapContext.${name}`, member('MapContext', name)] as const
			),
			['SourceContext.id', member('SourceContext', 'id')] as const,
			['MarkerContext.marker', member('MarkerContext', 'marker')] as const
		];

		expect(kept.filter(([, symbol]) => deprecation(symbol)).map(([name]) => name)).toEqual([]);
	});
});
