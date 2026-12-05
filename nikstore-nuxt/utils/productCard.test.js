import { describe, it, expect } from 'vitest'
import { toCardProduct } from './productCard'

const base = { _id: '1', slug: 's', name: 'کت', thumbnail: '/t.webp' }

describe('toCardProduct', () => {
  it('a discounted product carries the final price, the original and the percentage', () => {
    expect(toCardProduct({ ...base, minPrice: 2690000, finalPrice: 2421000, discountPercentage: 10 }))
      .toMatchObject({ price: 2421000, originalPrice: 2690000, discountPercent: 10, image: '/t.webp' })
  })
  it('no discount: no original price and no percentage', () => {
    expect(toCardProduct({ ...base, minPrice: 4299000, finalPrice: 4299000, discountPercentage: 0 }))
      .toMatchObject({ price: 4299000, originalPrice: null, discountPercent: 0 })
  })
  it('derives the percentage when the server did not send one', () => {
    expect(toCardProduct({ ...base, minPrice: 1000, finalPrice: 750 }).discountPercent).toBe(25)
  })
  it('missing prices never produce NaN or a fake discount', () => {
    expect(toCardProduct({ ...base })).toMatchObject({ price: 0, originalPrice: null, discountPercent: 0 })
  })
  it('falls back to the first image when there is no thumbnail', () => {
    expect(toCardProduct({ _id: '1', images: ['/a.webp'], minPrice: 5, finalPrice: 5 }).image).toBe('/a.webp')
  })
})
