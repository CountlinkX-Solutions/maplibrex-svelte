const ENTITIES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
};

/**
 * Escapes text for an option MapLibre writes as HTML, so that it shows as the
 * characters it is made of. Parsed, the result holds text alone, which no
 * sanitiser on any MapLibre release can turn into markup.
 */
export function escapeHtml(text: string): string {
	return text.replace(/[&<>"']/g, (character) => ENTITIES[character]);
}
