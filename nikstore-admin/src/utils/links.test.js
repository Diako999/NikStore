import { describe, it, expect } from 'vitest'
import { isHexColor, isSafeLink, validateSettingsLinks } from './links'

describe('isSafeLink', () => {
  it('accepts empty, site paths and https', () => {
    for (const ok of ['', null, undefined, '/uploads/a.webp', 'https://x.ir/a']) expect(isSafeLink(ok)).toBe(true)
  })
  it('rejects script, data, http and protocol-relative links', () => {
    for (const bad of ['javascript:alert(1)', 'data:x', 'http://x.ir', '//evil.com', 'instagram.com/x', '/a b']) expect(isSafeLink(bad)).toBe(false)
  })
})

describe('isHexColor', () => {
  it('requires #RRGGBB (or empty)', () => {
    expect(isHexColor('#1A3620')).toBe(true)
    expect(isHexColor('')).toBe(true)
    for (const bad of ['red', '#fff', '#12345', 'url(x)']) expect(isHexColor(bad)).toBe(false)
  })
})

describe('validateSettingsLinks', () => {
  const ok = () => ({ social: {}, announcementBar: { link: '', bgColor: '#1A3620', textColor: '#FFFFFF' }, addresses: [], footerLinks: [] })
  it('passes a clean form', () => expect(validateSettingsLinks(ok())).toBe(''))
  it('catches a social link without https (it would otherwise be a broken relative link)', () => {
    const f = ok(); f.social.instagram = 'instagram.com/nik'
    expect(validateSettingsLinks(f)).toMatch(/اینستاگرام/)
  })
  it('catches unsafe announcement link, map link and bad colour', () => {
    let f = ok(); f.announcementBar.link = 'javascript:alert(1)'; expect(validateSettingsLinks(f)).toMatch(/نوار اعلان/)
    f = ok(); f.addresses = [{ text: 'x', mapsUrl: 'http://maps' }]; expect(validateSettingsLinks(f)).toMatch(/نقشه/)
    f = ok(); f.announcementBar.bgColor = 'red'; expect(validateSettingsLinks(f)).toMatch(/رنگ/)
  })
})
