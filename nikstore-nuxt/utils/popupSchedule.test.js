import { describe, it, expect } from 'vitest'
import { markPopupShown, safePopupLink, shouldShowPopup } from './popupSchedule'

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } }
const popup = (over = {}) => ({ _id: 'p1', title: 'سلام', updatedAt: '1', showOncePer: 'day', ...over })
const T0 = 1_000_000_000_000

describe('shouldShowPopup', () => {
  it('never shows an empty popup', () => {
    expect(shouldShowPopup(popup({ title: '', description: '', imageUrl: '' }), { local: mem(), session: mem() })).toBe(false)
    expect(shouldShowPopup(null, {})).toBe(false)
  })
  it('"always" shows every time', () => {
    const s = { local: mem(), session: mem() }; const p = popup({ showOncePer: 'always' })
    markPopupShown(p, s); expect(shouldShowPopup(p, s)).toBe(true)
  })
  it('"session" shows once per session', () => {
    const s = { local: mem(), session: mem() }; const p = popup({ showOncePer: 'session' })
    expect(shouldShowPopup(p, s)).toBe(true); markPopupShown(p, s); expect(shouldShowPopup(p, s)).toBe(false)
  })
  it('"day" / "week" wait out their window', () => {
    const s = { local: mem(), session: mem() }
    const d = popup({ showOncePer: 'day' }); markPopupShown(d, { ...s, now: T0 })
    expect(shouldShowPopup(d, { ...s, now: T0 + 3600_000 })).toBe(false)
    expect(shouldShowPopup(d, { ...s, now: T0 + 25 * 3600_000 })).toBe(true)
    const w = popup({ _id: 'p2', showOncePer: 'week' }); markPopupShown(w, { ...s, now: T0 })
    expect(shouldShowPopup(w, { ...s, now: T0 + 3 * 24 * 3600_000 })).toBe(false)
    expect(shouldShowPopup(w, { ...s, now: T0 + 8 * 24 * 3600_000 })).toBe(true)
  })
  it('an edited popup (new updatedAt) is shown again', () => {
    const s = { local: mem(), session: mem() }
    markPopupShown(popup({ updatedAt: '1' }), { ...s, now: T0 })
    expect(shouldShowPopup(popup({ updatedAt: '2' }), { ...s, now: T0 + 1000 })).toBe(true)
  })
  it('survives blocked storage', () => {
    const broken = { getItem() { throw new Error('x') }, setItem() { throw new Error('x') } }
    expect(shouldShowPopup(popup(), { local: broken, session: broken })).toBe(true)
    expect(() => markPopupShown(popup(), { local: broken, session: broken })).not.toThrow()
  })
})

describe('safePopupLink', () => {
  it('allows site paths and https only', () => {
    expect(safePopupLink('/products')).toBe('/products')
    expect(safePopupLink('https://x.ir/a')).toBe('https://x.ir/a')
    for (const bad of ['javascript:alert(1)', '//evil.com', 'http://x.ir', 'products', '', null, undefined]) expect(safePopupLink(bad)).toBeNull()
  })
})
