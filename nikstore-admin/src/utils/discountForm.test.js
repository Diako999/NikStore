import { describe, it, expect } from 'vitest'
import {
  buildDiscountPayload, emptyDiscountForm, endOfDayISO, formFromDiscount,
  startOfDayISO, targetSummary, toLocalDateInput, validateDiscountForm,
} from './discountForm'

const form = (over = {}) => ({ ...emptyDiscountForm(), title: 'جشنواره', value: 20, ...over })

describe('validateDiscountForm', () => {
  it('accepts a simple "all products" percentage discount', () => {
    expect(validateDiscountForm(form())).toEqual([])
  })
  it('requires a title and a value above zero (the form used to default to 0)', () => {
    expect(validateDiscountForm(form({ title: ' ' }))).toHaveLength(1)
    expect(validateDiscountForm(form({ value: 0 }))[0]).toMatch(/مقدار/)
    expect(validateDiscountForm(form({ value: null }))[0]).toMatch(/مقدار/)
  })
  it('rejects a percentage above 100 but allows a large fixed amount', () => {
    expect(validateDiscountForm(form({ value: 150 }))[0]).toMatch(/۱۰۰/)
    expect(validateDiscountForm(form({ discountType: 'fixed', value: 150000 }))).toEqual([])
  })
  it('a specific scope must have something selected — otherwise the discount applies to nothing', () => {
    expect(validateDiscountForm(form({ targetType: 'products' }))[0]).toMatch(/محصول/)
    expect(validateDiscountForm(form({ targetType: 'categories' }))[0]).toMatch(/دسته/)
    expect(validateDiscountForm(form({ targetType: 'brands' }))[0]).toMatch(/برند/)
    expect(validateDiscountForm(form({ targetType: 'brand_category' }))[0]).toMatch(/برند/)
    expect(validateDiscountForm(form({ targetType: 'brand_category', brandIds: ['b1'] }))).toEqual([])
  })
  it('checks the coupon code format and the date order', () => {
    expect(validateDiscountForm(form({ code: 'ab' }))[0]).toMatch(/کد/)
    expect(validateDiscountForm(form({ code: 'sale-20' }))).toEqual([])
    expect(validateDiscountForm(form({ startDate: '2026-12-10', endDate: '2026-12-01' }))[0]).toMatch(/تاریخ/)
    expect(validateDiscountForm(form({ startDate: '2026-12-10' }))).toEqual([]) // one date alone is fine
  })
})

describe('buildDiscountPayload', () => {
  it('"all" sends no targets and drops empty optional fields', () => {
    const p = buildDiscountPayload(form({ description: '  ', code: '', maxDiscountAmount: null }))
    expect(p).toMatchObject({ targetType: 'all', targetIds: [], brandIds: [], value: 20, isActive: true })
    expect(p).not.toHaveProperty('code')
    expect(p).not.toHaveProperty('startDate')
    expect(p).not.toHaveProperty('maxDiscountAmount')
  })
  it('maps each scope to the right id arrays', () => {
    expect(buildDiscountPayload(form({ targetType: 'products', productIds: [{ _id: 'p1' }, 'p2'] })).targetIds).toEqual(['p1', 'p2'])
    expect(buildDiscountPayload(form({ targetType: 'categories', categoryIds: ['c1'] })).targetIds).toEqual(['c1'])
    const b = buildDiscountPayload(form({ targetType: 'brands', brandIds: ['b1'], categoryIds: ['ignored'] }))
    expect(b.brandIds).toEqual(['b1']); expect(b.targetIds).toEqual([])
    const bc = buildDiscountPayload(form({ targetType: 'brand_category', brandIds: ['b1'], categoryIds: ['c1'] }))
    expect(bc.brandIds).toEqual(['b1']); expect(bc.targetIds).toEqual(['c1'])
  })
  it('uppercases the code and converts dates to start/end of day', () => {
    const p = buildDiscountPayload(form({ code: 'sale-20', startDate: '2026-12-01', endDate: '2026-12-05' }))
    expect(p.code).toBe('SALE-20')
    expect(new Date(p.startDate).getHours()).toBe(0)
    const end = new Date(p.endDate)
    expect([end.getHours(), end.getMinutes(), end.getSeconds()]).toEqual([23, 59, 59])
  })
})

describe('dates', () => {
  it('end of day is after start of day on the same date', () => {
    expect(new Date(endOfDayISO('2026-12-05')).getTime()).toBeGreaterThan(new Date(startOfDayISO('2026-12-05')).getTime())
  })
  it('round-trips a local date without shifting a day (UTC slicing used to)', () => {
    expect(toLocalDateInput(startOfDayISO('2026-12-05'))).toBe('2026-12-05')
    expect(toLocalDateInput(endOfDayISO('2026-12-05'))).toBe('2026-12-05')
    expect(toLocalDateInput(null)).toBe('')
  })
})

describe('formFromDiscount / targetSummary', () => {
  it('rebuilds the picker state from a saved discount', () => {
    const f = formFromDiscount({ title: 't', discountType: 'percentage', value: 10, targetType: 'brand_category', targetIds: ['c1'], brandIds: ['b1'], isActive: false })
    expect(f).toMatchObject({ categoryIds: ['c1'], brandIds: ['b1'], productIds: [], isActive: false })
  })
  it('summarises the scope for the list', () => {
    expect(targetSummary({ targetType: 'all' })).toBe('همه محصولات')
    expect(targetSummary({ targetType: 'products', targetIds: ['a', 'b'] })).toBe('2 محصول')
    expect(targetSummary({ targetType: 'brand_category', targetIds: ['a'], brandIds: ['b', 'c'] })).toBe('2 برند + 1 دسته')
  })
})
