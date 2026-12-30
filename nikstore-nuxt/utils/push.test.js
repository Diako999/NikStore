import { describe, it, expect } from 'vitest'
import { urlBase64ToUint8Array, pushSupported } from './push'

describe('push helpers', () => {
  it('decodes a URL-safe base64 VAPID key to bytes', () => {
    // 0xfb 0xff 0xbe is "-_-" in URL-safe base64 ("+/+" in the standard alphabet)
    expect(Array.from(urlBase64ToUint8Array('-_--'))).toEqual([0xfb, 0xff, 0xbe])
  })

  it('handles missing padding', () => {
    expect(Array.from(urlBase64ToUint8Array('AQI'))).toEqual([1, 2])
  })

  it('reports no support outside a browser', () => {
    expect(pushSupported()).toBe(false)
  })
})
