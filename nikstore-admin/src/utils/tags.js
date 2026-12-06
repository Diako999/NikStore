// Pure helpers behind the tag picker (kept out of the component so they can be unit-tested).

/** Trim and collapse inner whitespace, so "  مد   زنانه " and "مد زنانه" are the same tag. */
export const normalizeTag = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** Adds the tag when missing, removes it when present. Returns a new array. */
export function toggleTag(selected, name) {
  const n = normalizeTag(name)
  if (!n) return [...selected]
  return selected.includes(n) ? selected.filter((t) => t !== n) : [...selected, n]
}

/** Saved tags that are not selected yet and match what was typed (empty query = all of them). */
export function suggestTags(library, selected, query) {
  const q = normalizeTag(query)
  return library.filter((t) => !selected.includes(t) && (!q || t.includes(q)))
}

/** True when the typed text is a brand-new tag (not already saved). */
export function isNewTag(library, query) {
  const q = normalizeTag(query)
  return !!q && !library.includes(q)
}

/** Old comma-separated text ("مد، پاییزه, تخفیف") -> clean unique list. */
export function parseTagText(text) {
  return [...new Set(String(text ?? '').split(/[،,]/).map(normalizeTag).filter(Boolean))]
}

/** Tag list from the API -> clean unique list; splits old entries that hold several comma-joined tags. */
export const splitTagList = (list) => [...new Set((list || []).flatMap(parseTagText))]
