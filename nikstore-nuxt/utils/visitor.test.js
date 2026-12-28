import { describe, it, expect } from 'vitest'
import { getVisitorId, isStaff, newVisitorId } from '~/utils/visitor'

const fakeStorage = (seed = {}) => {
  const m = new Map(Object.entries(seed))
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }
}

describe('visitor id', () => {
  it('creates a valid id once and then keeps returning the same one', () => {
    const s = fakeStorage()
    const a = getVisitorId(s)
    expect(a).toMatch(/^[A-Za-z0-9-]{16,64}$/)
    expect(getVisitorId(s)).toBe(a)
  })

  it('replaces a corrupt stored value', () => {
    const id = getVisitorId(fakeStorage({ 'nikstore-vid': '<script>' }))
    expect(id).toMatch(/^[A-Za-z0-9-]{16,64}$/)
  })

  it('still returns an id (stable for the page load) when storage throws', () => {
    const broken = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
    const a = getVisitorId(broken)
    expect(a).toMatch(/^[A-Za-z0-9-]{16,64}$/)
    expect(getVisitorId(broken)).toBe(a)
  })

  it('generates different ids', () => {
    expect(newVisitorId()).not.toBe(newVisitorId())
  })

  it('treats admins and managers as staff', () => {
    expect(isStaff({ role: 'admin' })).toBe(true)
    expect(isStaff({ role: 'manager' })).toBe(true)
    expect(isStaff({ role: 'user' })).toBe(false)
    expect(isStaff(null)).toBe(false)
  })
})
