// Pure maths for the product-image lightbox (pinch / wheel / double-tap zoom and panning).
// A "view" is { scale, x, y }: the image is scaled around the stage centre, then moved by (x, y) px.

export const MIN_SCALE = 1
export const MAX_SCALE = 5
export const DOUBLE_TAP_SCALE = 2.5

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export const IDENTITY = Object.freeze({ scale: MIN_SCALE, x: 0, y: 0 })

/** Zoom to `nextScale` keeping the point under (cx, cy) — measured from the stage centre — fixed. */
export function zoomAt(view, nextScale, cx = 0, cy = 0) {
  const scale = clamp(nextScale, MIN_SCALE, MAX_SCALE)
  const k = scale / view.scale
  return { scale, x: cx - (cx - view.x) * k, y: cy - (cy - view.y) * k }
}

/** Keep the zoomed image covering the stage: no panning past its edges, and no offset at scale 1. */
export function clampView(view, stage, img) {
  if (view.scale <= MIN_SCALE) return { ...IDENTITY }
  const maxX = Math.max(0, (img.w * view.scale - stage.w) / 2)
  const maxY = Math.max(0, (img.h * view.scale - stage.h) / 2)
  return { scale: view.scale, x: clamp(view.x, -maxX, maxX), y: clamp(view.y, -maxY, maxY) }
}

/** Double-tap / double-click: zoom in on the point, or back out when already zoomed. */
export function toggleZoom(view, cx, cy) {
  return view.scale > MIN_SCALE + 0.01 ? { ...IDENTITY } : zoomAt(view, DOUBLE_TAP_SCALE, cx, cy)
}

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
