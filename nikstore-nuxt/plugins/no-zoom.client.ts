// Locks page zoom on the whole site. The viewport meta and `touch-action` (theme.css) cover
// most browsers; these listeners cover the rest:
//  - iOS Safari ignores `user-scalable=no` and pinches via its own `gesture*` events,
//  - desktop browsers zoom the page on Ctrl + wheel / trackpad pinch and Ctrl + (+ / - / 0).
// The product photo viewer zooms its own image with its own handlers (ImageLightbox.vue).
export default defineNuxtPlugin(() => {
  const stop = (e: Event) => e.preventDefault()

  document.addEventListener('gesturestart', stop, { passive: false })
  document.addEventListener('gesturechange', stop, { passive: false })
  document.addEventListener('gestureend', stop, { passive: false })

  window.addEventListener('wheel', (e: WheelEvent) => {
    if (e.ctrlKey) e.preventDefault()
  }, { passive: false })

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey)) return
    if (['+', '=', '-', '_', '0'].includes(e.key)) e.preventDefault()
  })
})
