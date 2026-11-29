import { describe, it, expect } from 'vitest'
import { applyFormat, isSafeUrl } from './htmlFormat'

describe('applyFormat', () => {
  it('wraps the selection in bold', () => {
    const r = applyFormat('سلام دنیا', 0, 4, 'bold')
    expect(r.text).toBe('<strong>سلام</strong> دنیا')
    expect(r.text.slice(r.selStart, r.selEnd)).toBe('سلام')
  })
  it('inserts a placeholder when nothing is selected', () => {
    const r = applyFormat('', 0, 0, 'italic')
    expect(r.text).toBe('<em>متن کج</em>')
  })
  it('puts headings on their own line', () => {
    const r = applyFormat('متن قبلی', 8, 8, 'h2')
    expect(r.text).toBe('متن قبلی\n<h2>عنوان بخش</h2>')
  })
  it('turns selected lines into list items', () => {
    const r = applyFormat('الف\nب', 0, 5, 'ul')
    expect(r.text).toBe('<ul>\n  <li>الف</li>\n  <li>ب</li>\n</ul>')
  })
  it('builds a link only for a safe URL', () => {
    expect(applyFormat('کلیک', 0, 4, 'link', 'https://x.ir/a').text).toBe('<a href="https://x.ir/a">کلیک</a>')
    expect(applyFormat('کلیک', 0, 4, 'link', '/products').text).toContain('href="/products"')
    expect(applyFormat('کلیک', 0, 4, 'link', 'javascript:alert(1)').text).toBe('کلیک')
    expect(applyFormat('کلیک', 0, 4, 'link', '//evil.com').text).toBe('کلیک')
  })
  it('escapes quotes inside the link target', () => {
    expect(isSafeUrl('https://x.ir/"onmouseover="x')).toBe(true) // path chars are allowed…
    expect(applyFormat('a', 0, 1, 'link', 'https://x.ir/"x').text).toContain('&quot;') // …but never break out of the attribute
  })
  it('ignores unknown formats', () => {
    expect(applyFormat('abc', 0, 3, 'nope').text).toBe('abc')
  })
})
