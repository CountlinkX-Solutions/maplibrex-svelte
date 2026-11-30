import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseChangelog, parseInline } from './changelog.js';

/**
 * The changelog page renders CHANGELOG.md at build time, with no Markdown
 * dependency: the file uses headings for releases and sections, a summary
 * paragraph, one-line list items, inline code and issue numbers, and the
 * parser takes exactly that, failing the build on anything else rather than
 * dropping it.
 */

const file = readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8');

describe('parseInline', () => {
	it('splits text, inline code and issue numbers', () => {
		expect(parseInline('`<FeatureEvents>` hands `onclick` the features (#33).')).toEqual([
			{ kind: 'code', text: '<FeatureEvents>' },
			{ kind: 'text', text: ' hands ' },
			{ kind: 'code', text: 'onclick' },
			{ kind: 'text', text: ' the features (' },
			{ kind: 'issue', number: 33 },
			{ kind: 'text', text: ').' }
		]);
	});

	it('links every issue in a list of them, and none inside code', () => {
		expect(parseInline('(#2, #3) and `#4`')).toEqual([
			{ kind: 'text', text: '(' },
			{ kind: 'issue', number: 2 },
			{ kind: 'text', text: ', ' },
			{ kind: 'issue', number: 3 },
			{ kind: 'text', text: ') and ' },
			{ kind: 'code', text: '#4' }
		]);
	});

	it('keeps a lone backtick as text', () => {
		expect(parseInline('a ` b')).toEqual([{ kind: 'text', text: 'a ` b' }]);
	});
});

describe('parseChangelog', () => {
	it('reads releases, summaries and sections', () => {
		const releases = parseChangelog(
			[
				'# Changelog',
				'',
				'## 1.1.0',
				'',
				'A summary.',
				'',
				'### Added',
				'',
				'- One `thing` (#1).',
				'- Another.',
				'',
				'### Fixed',
				'',
				'- A fix.',
				'',
				'## 1.0.0',
				'',
				'First release.',
				''
			].join('\n')
		);

		expect(releases).toEqual([
			{
				version: '1.1.0',
				summary: [[{ kind: 'text', text: 'A summary.' }]],
				sections: [
					{
						title: 'Added',
						items: [
							[
								{ kind: 'text', text: 'One ' },
								{ kind: 'code', text: 'thing' },
								{ kind: 'text', text: ' (' },
								{ kind: 'issue', number: 1 },
								{ kind: 'text', text: ').' }
							],
							[{ kind: 'text', text: 'Another.' }]
						]
					},
					{ title: 'Fixed', items: [[{ kind: 'text', text: 'A fix.' }]] }
				]
			},
			{ version: '1.0.0', summary: [[{ kind: 'text', text: 'First release.' }]], sections: [] }
		]);
	});

	it('fails on a line it does not know, naming it, instead of dropping it', () => {
		expect(() => parseChangelog('## 1.0.0\n\n### Added\n\nStray text.\n')).toThrow(
			/line 5: "Stray text\."/
		);
		expect(() => parseChangelog('- An item before any release.\n')).toThrow(/line 1/);
		expect(() => parseChangelog('## 1.0.0\n\n- An item before any section.\n')).toThrow(/line 3/);
	});

	it('reads the whole of CHANGELOG.md, every item kept', () => {
		const releases = parseChangelog(file);
		const items = file.split('\n').filter((line) => line.startsWith('- ')).length;

		expect(releases.map((release) => release.version).slice(-4)).toEqual([
			'0.3.0',
			'0.2.0',
			'0.1.1',
			'0.1.0'
		]);
		const kept = releases.flatMap((release) => release.sections.flatMap(({ items }) => items));
		expect(kept).toHaveLength(items);
	});

	it('finds a one-sentence summary under every release', () => {
		const missing = parseChangelog(file)
			.filter((release) => release.summary.length === 0)
			.map((release) => release.version);

		expect(missing).toEqual([]);
	});
});
