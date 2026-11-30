import changelog from '../../../CHANGELOG.md?raw';
import { parseChangelog } from '../../docs/changelog.js';

/** Read from CHANGELOG.md when the site is built, so the page cannot drift from it. */
export function load() {
	return { releases: parseChangelog(changelog) };
}
