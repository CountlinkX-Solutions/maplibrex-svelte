/** Attribute values as an element had them before this library first set them. */
const originals = new WeakMap<Element, Map<string, string | null>>();

function put(element: Element, name: string, value: string | null): void {
	if (value === null) element.removeAttribute(name);
	else element.setAttribute(name, value);
}

/**
 * Sets each attribute given a value on an element MapLibre made, such as its
 * canvas, and gives one given none back the value the element had before it
 * was first set here, which is MapLibre's own.
 */
export function applyAttributes(
	element: Element,
	values: Record<string, string | number | null | undefined>
): void {
	let saved = originals.get(element);

	for (const [name, value] of Object.entries(values)) {
		if (value !== undefined && value !== null) {
			if (!saved) originals.set(element, (saved = new Map()));
			if (!saved.has(name)) saved.set(name, element.getAttribute(name));
			element.setAttribute(name, String(value));
		} else if (saved?.has(name)) {
			put(element, name, saved.get(name)!);
			saved.delete(name);
		}
	}
}

/** Gives back every attribute {@link applyAttributes} set on the element. */
export function restoreAttributes(element: Element): void {
	const saved = originals.get(element);
	if (!saved) return;

	for (const [name, value] of saved) put(element, name, value);
	originals.delete(element);
}
