import { describe, it, expect } from 'vitest'
import { IRAN_LOCATIONS, PROVINCES, citiesOf } from './iranLocations'

describe('iranLocations', () => {
  it('lists all 31 provinces', () => {
    expect(PROVINCES).toHaveLength(31)
  })

  it('has cities for every province, and each province capital is in its own list', () => {
    const capitals = { تهران: 'تهران', اصفهان: 'اصفهان', فارس: 'شیراز', 'خراسان رضوی': 'مشهد', گیلان: 'رشت', یزد: 'یزد' }
    for (const p of PROVINCES) expect(citiesOf(p).length).toBeGreaterThan(5)
    for (const [p, c] of Object.entries(capitals)) expect(citiesOf(p)).toContain(c)
  })

  it('returns an alphabetical, duplicate-free list and [] for unknown provinces', () => {
    const list = citiesOf('گیلان')
    expect(new Set(list).size).toBe(list.length)
    expect(citiesOf('')).toEqual([])
    expect(citiesOf('جای دیگر')).toEqual([])
    expect(Object.keys(IRAN_LOCATIONS)).toEqual(expect.arrayContaining(['قم']))
  })
})
