import { mountRailway } from './widget'

const instance = Symbol.for('new-year-railway/instance')
type Target = HTMLElement & { [instance]?: { element: HTMLElement; widget: ReturnType<typeof mountRailway> } }

export function start(config?: unknown) {
  const script = document.currentScript
  if (!(script instanceof HTMLScriptElement)) return

  function attach(source: HTMLScriptElement) {
    let target: HTMLElement | null
    if (source.dataset.target) {
      try { target = document.querySelector<HTMLElement>(source.dataset.target) } catch { return }
      if (!(target instanceof HTMLElement)) return
    } else {
      target = document.createElement('div')
      if (document.body.contains(source)) source.before(target)
      else document.body.append(target)
    }
    const host = target as Target
    const previous = host[instance]
    previous?.widget.destroy()
    previous?.element.remove()
    const element = document.createElement('div')
    host.append(element)
    host[instance] = { element, widget: mountRailway(element, config, { nonce: source.nonce }) }
  }

  if (document.body) attach(script)
  else window.addEventListener('DOMContentLoaded', () => attach(script), { once: true })
}
