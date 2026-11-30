import ts from 'typescript';
import { readFileSync } from 'node:fs';

/**
 * Reads the props each component declares in its `Props` type, and the
 * functions it exports, for the test that keeps the hand-written reference
 * in `registry.ts` in step with them.
 *
 * The `<script lang="ts">` blocks of a component are handed to the TypeScript
 * compiler as a `.ts` file beside it, so its imports resolve as they do in the
 * component, and the checker resolves `Props` through the types it is built
 * from, MapLibre's included. The rest of the script does not need to
 * type-check for that: runes and `.svelte` imports are left unresolved, and
 * no Svelte tooling is involved.
 */

export type DeclaredProp = {
	name: string;
	optional: boolean;
	/**
	 * Written in the component's own script, rather than taken from a type
	 * such as MapLibre's options or the shared event props.
	 */
	own: boolean;
};

export type DeclaredProps = {
	props: DeclaredProp[];
	/** `Props` has a string index signature, so it takes any prop name. */
	anyName: boolean;
	/** The props given a default of `$bindable()`. */
	bindable: string[];
	/** What the instance script exports, which `bind:this` reaches. */
	exports: string[];
};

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

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
const BINDABLE = /([\w$]+)(?:\s*:\s*[\w$]+)?\s*=\s*\$bindable\(/g;
const EXPORTED = /^\s*export\s+(?:function|const|let|class)\s+([\w$]+)/gm;

/**
 * The names the instance script exports. A module script's exports belong
 * to the file, not to an instance, so they are left out.
 */
function instanceExports(component: string): string[] {
	return [...component.matchAll(SCRIPT)]
		.filter(([, attributes]) => !/\bmodule\b/.test(attributes))
		.flatMap(([, , body]) => [...body.matchAll(EXPORTED)].map((match) => match[1]));
}

/** Splits a `generics` attribute on the commas between its parameters. */
function splitParameters(generics: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let start = 0;
	for (let index = 0; index < generics.length; index += 1) {
		const char = generics[index];
		if ('<([{'.includes(char)) depth += 1;
		else if ('>)]}'.includes(char)) depth -= 1;
		else if (char === ',' && depth === 0) {
			parts.push(generics.slice(start, index));
			start = index + 1;
		}
	}
	parts.push(generics.slice(start));
	return parts.map((part) => part.trim()).filter(Boolean);
}

/**
 * The scripts of a component as one TypeScript source. A generic parameter
 * becomes an alias of its default, or of its constraint, which is what a
 * consumer who does not name it gets.
 */
function scriptSource(component: string): string {
	let source = '';
	for (const [, attributes, body] of component.matchAll(SCRIPT)) {
		const generics = attributes.match(/generics="([^"]*)"/)?.[1];
		for (const parameter of generics ? splitParameters(generics) : []) {
			const [, name, constraint, fallback] =
				parameter.match(/^([\w$]+)(?:\s+extends\s+(.+?))?(?:\s*=\s*(.+))?$/s) ?? [];
			source += `type ${name} = ${(fallback ?? constraint ?? 'unknown').trim()};\n`;
		}
		source += `${body}\n`;
	}
	return source;
}

/** The declared props of each `.svelte` file, keyed by its absolute path. */
export function readDeclaredProps(files: string[]): Map<string, DeclaredProps> {
	const scripts = new Map(files.map((file) => [`${file}.ts`, readFileSync(file, 'utf8')]));
	const sources = new Map([...scripts].map(([name, text]) => [name, scriptSource(text)]));

	const host = ts.createCompilerHost(OPTIONS);
	const { getSourceFile, fileExists, readFile } = host;
	host.getSourceFile = (name, language, ...rest) => {
		const text = sources.get(name);
		return text === undefined
			? getSourceFile.call(host, name, language, ...rest)
			: ts.createSourceFile(name, text, language);
	};
	host.fileExists = (name) => sources.has(name) || fileExists.call(host, name);
	host.readFile = (name) => sources.get(name) ?? readFile.call(host, name);

	const program = ts.createProgram([...sources.keys()], OPTIONS, host);
	const checker = program.getTypeChecker();
	const result = new Map<string, DeclaredProps>();

	for (const [name, text] of scripts) {
		const file = program.getSourceFile(name);
		const declaration = file?.statements.find(
			(statement): statement is ts.TypeAliasDeclaration | ts.InterfaceDeclaration =>
				(ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) &&
				statement.name.text === 'Props'
		);
		if (!file || !declaration) throw new Error(`${name.slice(0, -3)} declares no Props type`);

		const type = checker.getTypeAtLocation(declaration.name);
		const props = checker.getPropertiesOfType(type).map((symbol) => ({
			name: symbol.name,
			optional: (symbol.flags & ts.SymbolFlags.Optional) !== 0,
			own: (symbol.declarations ?? []).some((node) => node.getSourceFile() === file)
		}));
		const anyName = checker
			.getIndexInfosOfType(type)
			.some((info) => info.keyType.flags & ts.TypeFlags.String);
		const bindable = [...text.matchAll(BINDABLE)].map((match) => match[1]);

		result.set(name.slice(0, -3), { props, anyName, bindable, exports: instanceExports(text) });
	}

	return result;
}
