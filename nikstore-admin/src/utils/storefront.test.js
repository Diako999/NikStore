import { describe, it, expect } from 'vitest'
import { storefrontOrigin, storefrontProductUrl } from './storefront'

const at = (hostname, protocol = 'https:') => ({ protocol, hostname })

describe('storefront links', () => {
  it('strips the admin. subdomain in production', () => {
    expect(storefrontOrigin(at('admin.nikstoree.ir'), '')).toBe('https://nikstoree.ir')
  })
  it('points local dev at the Nuxt port', () => {
    expect(storefrontOrigin(at('localhost', 'http:'), '')).toBe('http://localhost:3005')
  })
  it('prefers VITE_STOREFRONT_URL and drops its trailing slash', () => {
    expect(storefrontOrigin(at('admin.x.ir'), 'https://shop.example.com/')).toBe('https://shop.example.com')
  })
  it('builds the product page url from the slug', () => {
    expect(storefrontProductUrl('blue-hoodie', at('admin.nikstoree.ir'), '')).toBe('https://nikstoree.ir/product/blue-hoodie')
    expect(storefrontProductUrl('', at('admin.nikstoree.ir'), '')).toBe('')
  })
})
