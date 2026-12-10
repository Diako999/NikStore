import { describe, it, expect } from 'vitest'
import {
  buildDiscountPayload, buildProductDiscountPayload, discountPreview, emptyProductDiscount, lowestVariantPrice, productDiscountFromRow, validateProductDiscount, emptyDiscountForm, endOfDayISO, formFromDiscount,
  startOfDayISO, targetSummary, targetTypeOf, toLocalDateInput, validateDiscountForm,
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
  it('"apply to" must have something selected unless "all products" is on — otherwise it applies to nothing', () => {
    expect(validateDiscountForm(form({ appliesToAll: false }))[0]).toMatch(/محصول/)
    expect(validateDiscountForm(form({ appliesToAll: false, productIds: ['p1'] }))).toEqual([])
    expect(validateDiscountForm(form({ appliesToAll: false, categoryIds: ['c1'] }))).toEqual([])
    expect(validateDiscountForm(form({ appliesToAll: false, brandIds: ['b1'] }))).toEqual([])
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
    // sent as null so that clearing a field on an existing discount removes the stored value
    expect(p).toMatchObject({ code: null, startDate: null, endDate: null, maxDiscountAmount: null, minOrderAmount: null, description: '' })
  })
  it('maps each kind of pick to the right id arrays (single kinds keep the original target types)', () => {
    const pr = buildDiscountPayload(form({ appliesToAll: false, productIds: [{ _id: 'p1' }, 'p2'] }))
    expect(pr).toMatchObject({ targetType: 'products', targetIds: ['p1', 'p2'], productIds: [] })
    const ca = buildDiscountPayload(form({ appliesToAll: false, categoryIds: ['c1'] }))
    expect(ca).toMatchObject({ targetType: 'categories', targetIds: ['c1'] })
    const br = buildDiscountPayload(form({ appliesToAll: false, brandIds: ['b1'] }))
    expect(br).toMatchObject({ targetType: 'brands', brandIds: ['b1'], targetIds: [] })
  })
  it('a mix of products and categories becomes ONE "selection" discount', () => {
    const p = buildDiscountPayload(form({ appliesToAll: false, productIds: ['p1'], categoryIds: ['c1', 'c2'], brandIds: ['b1'] }))
    expect(p).toMatchObject({ targetType: 'selection', productIds: ['p1'], targetIds: ['c1', 'c2'], brandIds: ['b1'] })
  })
  it('"all products" ignores anything that was picked before the switch was turned on', () => {
    const p = buildDiscountPayload(form({ appliesToAll: true, productIds: ['p1'], categoryIds: ['c1'] }))
    expect(p).toMatchObject({ targetType: 'all', targetIds: [], productIds: [], brandIds: [] })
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
  it('rebuilds the picker state from a saved discount of every type', () => {
    const base = { title: 't', discountType: 'percentage', value: 10 }
    expect(formFromDiscount({ ...base, targetType: 'all' }).appliesToAll).toBe(true)
    expect(formFromDiscount({ ...base, targetType: 'products', targetIds: ['p1'] })).toMatchObject({ appliesToAll: false, productIds: ['p1'], categoryIds: [] })
    expect(formFromDiscount({ ...base, targetType: 'categories', targetIds: ['c1'] })).toMatchObject({ categoryIds: ['c1'], productIds: [] })
    expect(formFromDiscount({ ...base, targetType: 'brand_category', targetIds: ['c1'], brandIds: ['b1'], isActive: false }))
      .toMatchObject({ categoryIds: ['c1'], brandIds: ['b1'], productIds: [], isActive: false })
    expect(formFromDiscount({ ...base, targetType: 'selection', productIds: ['p1'], targetIds: ['c1'] }))
      .toMatchObject({ productIds: ['p1'], categoryIds: ['c1'], brandIds: [] })
  })
  it('editing a discount and saving it unchanged keeps its target type', () => {
    const row = { title: 't', discountType: 'percentage', value: 10, targetType: 'selection', productIds: ['p1'], targetIds: ['c1'], brandIds: [] }
    expect(targetTypeOf(formFromDiscount(row))).toBe('selection')
    expect(targetTypeOf(formFromDiscount({ ...row, targetType: 'products', targetIds: ['p1'] }))).toBe('products')
  })
  it('summarises the scope for the list', () => {
    expect(targetSummary({ targetType: 'all' })).toBe('همه محصولات')
    expect(targetSummary({ targetType: 'products', targetIds: ['a', 'b'] })).toBe('2 محصول')
    expect(targetSummary({ targetType: 'brand_category', targetIds: ['a'], brandIds: ['b', 'c'] })).toBe('2 برند + 1 دسته')
    expect(targetSummary({ targetType: 'selection', productIds: ['p'], targetIds: ['a', 'b'], brandIds: [] })).toBe('1 محصول + 2 دسته')
  })
})

describe('discountPreview', () => {
  it('percentage, with and without a cap', () => {
    expect(discountPreview({ discountType: 'percentage', value: 10 })).toEqual({ original: 1000000, final: 900000 })
    expect(discountPreview({ discountType: 'percentage', value: 50, maxDiscountAmount: 100000 })).toEqual({ original: 1000000, final: 900000 })
  })
  it('fixed amount never goes below zero', () => {
    expect(discountPreview({ discountType: 'fixed', value: 250000 })).toEqual({ original: 1000000, final: 750000 })
    expect(discountPreview({ discountType: 'fixed', value: 5000000 }).final).toBe(0)
  })
  it('is null until a value is entered', () => {
    expect(discountPreview({ discountType: 'percentage', value: null })).toBeNull()
  })
})

describe("a product's own discount card", () => {
  it('a switched-off card is always valid and carries nothing', () => {
    expect(validateProductDiscount(emptyProductDiscount())).toEqual([])
    expect(validateProductDiscount({ ...emptyProductDiscount(), value: 999 })).toEqual([])
  })
  it('a switched-on card needs a value, a percentage within 100 and dates in order', () => {
    const on = { ...emptyProductDiscount(), enabled: true }
    expect(validateProductDiscount(on)[0]).toMatch(/مقدار/)
    expect(validateProductDiscount({ ...on, value: 150 })[0]).toMatch(/۱۰۰/)
    expect(validateProductDiscount({ ...on, discountType: 'fixed', value: 150000 })).toEqual([])
    expect(validateProductDiscount({ ...on, value: 10, startDate: '2026-12-10', endDate: '2026-12-01' })[0]).toMatch(/تاریخ/)
    expect(validateProductDiscount({ ...on, value: 10, startDate: '2026-12-10' })).toEqual([])
  })
  it('builds the API body, with the end date running to the end of its day', () => {
    const p = buildProductDiscountPayload({ enabled: true, discountType: 'percentage', value: '15', startDate: '2026-12-01', endDate: '2026-12-05' })
    expect(p).toMatchObject({ discountType: 'percentage', value: 15, isActive: true })
    expect(new Date(p.startDate).getHours()).toBe(0)
    expect(new Date(p.endDate).getHours()).toBe(23)
    expect(buildProductDiscountPayload({ ...emptyProductDiscount(), enabled: true, value: 5 })).not.toHaveProperty('startDate')
  })
  it('restores the card from a saved discount (and is off when there is none or it is inactive)', () => {
    expect(productDiscountFromRow(null).enabled).toBe(false)
    expect(productDiscountFromRow({ discountType: 'fixed', value: 5000, isActive: true })).toMatchObject({ enabled: true, discountType: 'fixed', value: 5000 })
    expect(productDiscountFromRow({ discountType: 'fixed', value: 5000, isActive: false }).enabled).toBe(false)
  })
  it('the example uses the cheapest active variant', () => {
    expect(lowestVariantPrice([{ price: 300 }, { price: 200 }, { price: 100, isActive: false }])).toBe(200)
    expect(lowestVariantPrice([])).toBe(0)
  })
})

describe('buildDiscountPayload: a fixed amount has no cap', () => {
  it('drops a cap typed before switching from percentage to fixed', () => {
    const p = buildDiscountPayload({ ...emptyDiscountForm(), title: 'x', discountType: 'fixed', value: 5000, maxDiscountAmount: 100 })
    expect(p.maxDiscountAmount).toBeNull()
  })
})
