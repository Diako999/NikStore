// Helpers for the blog editor's formatting toolbar: wrap the selected text (or insert a placeholder)
// in the right HTML tags. Pure functions so they can be unit-tested without a DOM.

const BLOCKS = {
  h2: ['<h2>', '</h2>', 'عنوان بخش'],
  h3: ['<h3>', '</h3>', 'زیرعنوان'],
  p: ['<p>', '</p>', 'متن پاراگراف'],
  quote: ['<blockquote>', '</blockquote>', 'نقل‌قول'],
}
const INLINE = {
  bold: ['<strong>', '</strong>', 'متن پررنگ'],
  italic: ['<em>', '</em>', 'متن کج'],
}

const escapeAttr = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** Only a site path or https URL may become a link target. */
export const isSafeUrl = (v) => /^(\/(?!\/)\S*|https:\/\/\S+)$/.test(String(v || '').trim())

/**
 * @returns {{ text: string, selStart: number, selEnd: number }} the new text and where to put the selection
 */
export function applyFormat(text, start, end, kind, arg) {
  const before = text.slice(0, start)
  const selected = text.slice(start, end)
  const after = text.slice(end)

  let open, close, inner
  if (BLOCKS[kind] || INLINE[kind]) {
    ;[open, close, inner] = BLOCKS[kind] || INLINE[kind]
    inner = selected || inner
  } else if (kind === 'ul' || kind === 'ol') {
    const tag = kind
    const items = (selected || 'مورد اول\nمورد دوم').split(/\r?\n/).filter((l) => l.trim())
    open = `<${tag}>\n`
    close = `\n</${tag}>`
    inner = items.map((l) => `  <li>${l.trim()}</li>`).join('\n')
  } else if (kind === 'link') {
    if (!isSafeUrl(arg)) return { text, selStart: start, selEnd: end }
    open = `<a href="${escapeAttr(String(arg).trim())}">`
    close = '</a>'
    inner = selected || 'متن لینک'
  } else {
    return { text, selStart: start, selEnd: end }
  }

  // Block elements start on their own line so the HTML stays readable.
  const lead = BLOCKS[kind] || kind === 'ul' || kind === 'ol' ? (before && !before.endsWith('\n') ? '\n' : '') : ''
  const trail = BLOCKS[kind] || kind === 'ul' || kind === 'ol' ? (after && !after.startsWith('\n') ? '\n' : '') : ''
  const out = before + lead + open + inner + close + trail + after
  const innerStart = (before + lead + open).length
  return { text: out, selStart: innerStart, selEnd: innerStart + inner.length }
}
