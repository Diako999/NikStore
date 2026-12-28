import { describe, it, expect } from 'vitest'
import { MAX_SCALE, clampView, toggleZoom, zoomAt } from '~/utils/zoomMath'

describe('zoomMath', () => {
  it('zooming at the centre only changes the scale', () => {
    expect(zoomAt({ scale: 1, x: 0, y: 0 }, 2)).toEqual({ scale: 2, x: 0, y: 0 })
  })

  it('keeps the point under the finger fixed', () => {
    const v = zoomAt({ scale: 1, x: 0, y: 0 }, 2, 100, 40)
    // the image point that was at (100, 40) must still be at (100, 40) after scaling
    expect((100 - v.x) / v.scale).toBeCloseTo(100)
    expect((40 - v.y) / v.scale).toBeCloseTo(40)
  })

  it('never exceeds the max or goes below 1', () => {
    expect(zoomAt({ scale: 1, x: 0, y: 0 }, 99).scale).toBe(MAX_SCALE)
    expect(zoomAt({ scale: 2, x: 5, y: 5 }, 0.2).scale).toBe(1)
  })

  it('clamps panning to the image edges and resets the offset at scale 1', () => {
    const stage = { w: 400, h: 400 }
    const img = { w: 400, h: 300 }
    expect(clampView({ scale: 2, x: 999, y: 999 }, stage, img)).toEqual({ scale: 2, x: 200, y: 100 })
    expect(clampView({ scale: 1, x: 50, y: 50 }, stage, img)).toEqual({ scale: 1, x: 0, y: 0 })
  })

  it('does not allow panning along an axis where the zoomed image still fits', () => {
    expect(clampView({ scale: 1.2, x: 80, y: 0 }, { w: 400, h: 400 }, { w: 200, h: 200 }).x).toBe(0)
  })

  it('double-tap zooms in, then back out', () => {
    const zoomed = toggleZoom({ scale: 1, x: 0, y: 0 }, 10, 10)
    expect(zoomed.scale).toBeGreaterThan(1)
    expect(toggleZoom(zoomed, 0, 0)).toEqual({ scale: 1, x: 0, y: 0 })
  })
})
