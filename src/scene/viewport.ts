import { createMiniature } from './miniature'
import { createPlan } from './plan'
import type { RailView } from './types'

function surface() {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', 'Snowy model railway. Drag to turn the view.')
  return canvas
}

export function mountViewport(host: HTMLElement, onPick?: (index: number) => void) {
  let canvas = surface()
  host.replaceChildren(canvas)
  let view: RailView | undefined
  try {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (gl) view = createMiniature(canvas, gl)
  } catch {
    canvas = surface()
    host.replaceChildren(canvas)
  }
  view ??= createPlan(canvas)
  const active = view
  host.dataset.renderer = active.mode
  const scope = new AbortController()
  const listen = { signal: scope.signal }
  let drag: { pointer: number; x: number; last: number; y: number; moved: boolean } | undefined

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return
    drag = { pointer: event.pointerId, x: event.clientX, last: event.clientX, y: event.clientY, moved: false }
    canvas.setPointerCapture(event.pointerId)
  }, listen)
  canvas.addEventListener('pointermove', event => {
    if (!drag || drag.pointer !== event.pointerId) return
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return
    drag.moved = true
    active.orbit((drag.last - event.clientX) * .007)
    drag.last = event.clientX
  }, listen)
  function release(event: PointerEvent, pick: boolean) {
    if (!drag || drag.pointer !== event.pointerId) return
    const moved = drag.moved
    drag = undefined
    if (!pick || moved || !onPick) return
    const index = active.hit(event.clientX, event.clientY)
    if (index !== undefined) onPick(index)
  }
  canvas.addEventListener('pointerup', event => release(event, true), listen)
  canvas.addEventListener('pointercancel', event => release(event, false), listen)
  canvas.addEventListener('lostpointercapture', event => release(event, false), listen)

  return {
    ...active,
    destroy() {
      scope.abort()
      active.destroy()
      canvas.remove()
      delete host.dataset.renderer
    },
  }
}
