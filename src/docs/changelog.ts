/**
 * Reads CHANGELOG.md for the changelog page, at build time.
 *
 * Takes the Markdown the file is written in and nothing more: `## version`
 * starts a release, `### title` a section of it, a line of text before the
 * first section is the release's summary, and `- ` starts an item of one
 * line. In a line, backticks mark code and `#123` an issue. Anything else
 * throws, naming the line, so that the build fails instead of the page
 * dropping it.
 */

/** A run of a line: plain text, inline code, or an issue number. */
export type Inline =
	| { kind: 'text'; text: string }
	| { kind: 'code'; text: string }
	| { kind: 'issue'; number: number };

export type ChangelogSection = { title: string; items: Inline[][] };

export type Release = {
	version: string;
	/** Paragraphs before the first section. */
	summary: Inline[][];
	sections: ChangelogSection[];
};

/** Text with its issue numbers, such as `(#2, #3)`, as runs of their own. */
function textRuns(text: string): Inline[] {
	const runs: Inline[] = [];
	let start = 0;
	for (const match of text.matchAll(/#(\d+)\b/g)) {
		if (match.index > start) runs.push({ kind: 'text', text: text.slice(start, match.index) });
		runs.push({ kind: 'issue', number: Number(match[1]) });
		start = match.index + match[0].length;
	}
	if (start < text.length) runs.push({ kind: 'text', text: text.slice(start) });
	return runs;
}

export function parseInline(line: string): Inline[] {
	const runs: Inline[] = [];
	let rest = line;
	for (;;) {
		const open = rest.indexOf('`');
		const close = open === -1 ? -1 : rest.indexOf('`', open + 1);
		if (close === -1) break;
		runs.push(...textRuns(rest.slice(0, open)));
		runs.push({ kind: 'code', text: rest.slice(open + 1, close) });
		rest = rest.slice(close + 1);
	}
	runs.push(...textRuns(rest));
	return runs;
}

export function parseChangelog(markdown: string): Release[] {
	const releases: Release[] = [];

	markdown.split('\n').forEach((line, index) => {
		const release = releases.at(-1);
		const section = release?.sections.at(-1);
		const fail = () => {
			throw new Error(
				`CHANGELOG.md, line ${index + 1}: "${line}" is not a release, a section or an item`
			);
		};

		if (line.trim() === '' || line.startsWith('# ')) return;
		if (line.startsWith('## ')) {
			releases.push({ version: line.slice(3).trim(), summary: [], sections: [] });
		} else if (line.startsWith('### ')) {
			if (!release) fail();
			release?.sections.push({ title: line.slice(4).trim(), items: [] });
		} else if (line.startsWith('- ')) {
			if (!section) fail();
			section?.items.push(parseInline(line.slice(2)));
		} else if (release && !section) {
			release.summary.push(parseInline(line));
		} else {
			fail();
		}
	});

	return releases;
}
