import { describe, it, expect } from 'vitest'
import { safeColor, safeLink, telHref } from './safeLink'

describe('safeLink', () => {
  it('allows site paths and https URLs', () => {
    expect(safeLink('/products')).toBe('/products')
    expect(safeLink(' https://example.com/a ')).toBe('https://example.com/a')
  })
  it('drops everything else', () => {
    for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:1', 'data:text/html,x', '//evil.com', 'http://x.ir', 'products', '/a b', '', null, undefined, 42])
      expect(safeLink(bad)).toBeNull()
  })
  it('returns the fallback when given one', () => {
    expect(safeLink('javascript:1', '/')).toBe('/')
  })
})

describe('safeColor', () => {
  it('accepts hex colours only', () => {
    expect(safeColor('#1A3620')).toBe('#1A3620')
    expect(safeColor('#fff')).toBe('#fff')
    for (const bad of ['red', 'url(x)', '#12', 'expression(1)', '#1A3620; background:url(x)', null]) expect(safeColor(bad)).toBeNull()
    expect(safeColor('nope', '#000')).toBe('#000')
  })
})

describe('telHref', () => {
  it('builds a tel: link from messy input', () => {
    expect(telHref('021-1234 5678')).toBe('tel:02112345678')
    expect(telHref('+98 912 345 6789')).toBe('tel:+989123456789')
  })
  it('returns null without enough digits', () => {
    expect(telHref('')).toBeNull()
    expect(telHref('abc')).toBeNull()
    expect(telHref(null)).toBeNull()
  })
})
