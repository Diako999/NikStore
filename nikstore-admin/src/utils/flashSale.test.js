import { describe, it, expect } from 'vitest'
import {
  buildFlashSalePayload, emptyFlashSale, flashSaleFromRecord, flashSaleStatus, toLocalDateTimeInput, validateFlashSale,
} from './flashSale'

const form = (over = {}) => ({ ...emptyFlashSale(), isVisible: true, value: 30, productIds: ['p1'], ...over })

describe('validateFlashSale', () => {
  it('accepts a complete offer', () => expect(validateFlashSale(form())).toEqual([]))
  it('a hidden offer may be saved with nothing in it, a visible one may not', () => {
    expect(validateFlashSale(form({ isVisible: false, productIds: [] }))).toEqual([])
    expect(validateFlashSale(form({ productIds: [] }))[0]).toMatch(/محصول/)
  })
  it('needs a sensible value and an end in the future', () => {
    expect(validateFlashSale(form({ value: 0 }))).toHaveLength(1)
    expect(validateFlashSale(form({ value: 101 }))[0]).toMatch(/۱۰۰/)
    expect(validateFlashSale(form({ endDate: '2020-01-01T10:00' }))[0]).toMatch(/آینده/)
  })
})

describe('payload and record', () => {
  it('round-trips the end time without shifting it', () => {
    const p = buildFlashSalePayload(form({ endDate: '2030-05-04T21:30' }))
    expect(toLocalDateTimeInput(p.endDate)).toBe('2030-05-04T21:30')
    expect(buildFlashSalePayload(form()).endDate).toBeNull()
  })
  it('reads a stored offer back into the form', () => {
    const f = flashSaleFromRecord({ title: 't', description: 's', value: 20, discountType: 'fixed', isActive: false, productIds: ['p'], targetIds: ['c'] })
    expect(f).toMatchObject({ isVisible: false, subtitle: 's', productIds: ['p'], categoryIds: ['c'] })
  })
  it('says why an offer is not on the site', () => {
    expect(flashSaleStatus(null).live).toBe(false)
    expect(flashSaleStatus({ isActive: true, productIds: ['p'], endDate: '2020-01-01' }).text).toMatch(/تمام/)
    expect(flashSaleStatus({ isActive: false, productIds: ['p'] }).text).toMatch(/خاموش/)
    expect(flashSaleStatus({ isActive: true, productIds: [], targetIds: [] }).live).toBe(false)
    expect(flashSaleStatus({ isActive: true, productIds: ['p'] }).live).toBe(true)
  })
})
