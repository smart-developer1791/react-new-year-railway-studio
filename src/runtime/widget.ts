import { coordinate, normalize, type Railway } from '../rail/model'
import { createRide, schedule, type Ride, type RideFrame, type Service } from '../rail/ride'
import { buildRoute } from '../rail/route'
import { idleFrame } from '../scene/types'
import { mountViewport } from '../scene/viewport'

const css = `
  :host { all: initial; display: block; min-width: 0; color-scheme: light; }
  *, *::before, *::after { box-sizing: border-box; }
  .railway {
    container: railway / inline-size;
    color: #233e39;
    background: #f9fcf7;
    border: 1px solid #afc8bc;
    border-radius: 12px;
    overflow: hidden;
    font: 400 .9375rem / 1.4 system-ui, sans-serif;
  }
  h2 { font-size: clamp(1.13rem, 3cqi, 1.48rem); line-height: 1.17; margin: 0; overflow-wrap: anywhere; }
  .widget-title { padding: 13px 15px; }
  .stage { position: relative; height: clamp(300px, 42cqi, 510px); background: radial-gradient(ellipse at 38% 25%, #f6f7e9, #dae8df 55%, #a8c3bb 100%); }
  .railway.studio .stage { height: clamp(350px, 45cqi, 555px); }
  .viewport, canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  canvas { touch-action: pan-y; cursor: grab; }
  canvas:active { cursor: grabbing; }
  button, input { font: inherit; }
  button {
    cursor: pointer; min-height: 35px; border: 1px solid #aebfb4; border-radius: 6px; padding: 5px 9px;
    background: #fafff7; color: #214139; font-weight: 650;
  }
  button:hover { background: #e8f3e7; border-color: #709b88; }
  button:focus-visible, input:focus-visible { outline: 2px solid #d78345; outline-offset: 3px; }
  button:disabled { opacity: .48; cursor: default; }
  .camera { position: absolute; display: flex; flex-wrap: wrap; justify-content: end; gap: 5px; inset: 10px 11px auto auto; }
  .camera button { font-size: .79rem; min-height: 30px; padding: 3px 8px; background: #f8fff3e6; }
  .fallback { position: absolute; inset: 12px auto auto 12px; color: #2e574a; background: #f9fff2dc; border-radius: 5px; font-size: .79rem; padding: 4px 7px; }
  .station-note { position: absolute; inset: auto auto 12px 12px; max-width: min(390px, calc(100% - 24px)); background: #fafff3ed; color: #294438; border: 1px solid #a3b8a8; border-radius: 8px; padding: 7px 10px; box-shadow: 0 4px 13px #344c3c28; }
  .station-name { display: block; font-size: .94rem; font-weight: 750; }
  .station-greeting { display: block; margin-top: 2px; font-size: .85rem; overflow-wrap: anywhere; }
  .transport, .stops { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 9px 11px; }
  .transport { border-block: 1px solid #c8dacf; background: #f1f8f0; }
  .transport input { flex: 1 1 90px; min-width: 70px; accent-color: #286352; }
  .toggle { color: #fff; background: #286352; border-color: #286352; }
  .toggle:hover:not(:disabled) { color: #fff; background: #357862; }
  .readout { color: #4a665a; font: .81rem / 1.3 ui-monospace, monospace; white-space: nowrap; }
  .stops button { min-height: 30px; padding: 3px 7px; font-size: .82rem; }
  .stops button[aria-current="true"] { border-color: #5f927d; background: #dcece0; }
  [hidden] { display: none !important; }
  @container railway (max-width: 530px) {
    .stage, .railway.studio .stage { height: clamp(294px, 91cqi, 392px); }
    .station-note { inset: auto 8px 8px; max-width: 100%; }
    .camera { inset: 7px 7px auto auto; }
    .camera button { padding-inline: 5px; }
    .camera .reset-view { display: none; }
    .fallback { inset: auto 8px 63px auto; }
  }
`

const markup = `
  <section class="railway" aria-label="New Year model railway">
    <header class="widget-title"><h2></h2></header>
    <div class="stage">
      <div class="viewport"></div>
      <span class="fallback" hidden>Plan view</span>
      <div class="camera" role="group" aria-label="Camera">
        <button type="button" class="turn" aria-label="Turn the model">Turn</button>
        <button type="button" class="zoom-in" aria-label="Zoom in">+</button>
        <button type="button" class="zoom-out" aria-label="Zoom out">−</button>
        <button type="button" class="reset-view">Reset view</button>
      </div>
      <div class="station-note" role="status" aria-live="polite">
        <strong class="station-name"></strong>
        <span class="station-greeting"></span>
      </div>
    </div>
    <div class="transport">
      <button type="button" class="toggle">Depart</button>
      <button type="button" class="restart">Restart</button>
      <input class="seek" type="range" min="0" max="1" step=".05" aria-label="Ride timeline">
      <span class="readout"></span>
    </div>
    <div class="stops" aria-label="Station calls" role="group"></div>
  </section>
`

type Options = { studio?: boolean; nonce?: string; onPick?: (index: number) => void }

export function mountRailway(container: HTMLElement, value?: unknown, options: Options = {}) {
  const root = container.shadowRoot ?? container.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  if (options.nonce) style.nonce = options.nonce
  style.textContent = css
  const template = document.createElement('template')
  template.innerHTML = markup
  root.replaceChildren(style, template.content)
  container.dataset.newYearRailway = ''
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const scope = new AbortController()
  const listen = { signal: scope.signal }
  const view = mountViewport(find('.viewport'), options.onPick)
  const railwayEl = find('.railway')
  railwayEl.classList.toggle('studio', !!options.studio)
  find('.widget-title').hidden = !!options.studio
  find('.fallback').hidden = view.mode === 'webgl'
  const stationName = find('.station-name')
  const greeting = find('.station-greeting')
  const toggle = find<HTMLButtonElement>('.toggle')
  const restart = find<HTMLButtonElement>('.restart')
  const seek = find<HTMLInputElement>('.seek')
  const readout = find('.readout')
  const stops = find('.stops')
  let service: Service | undefined
  let ride: Ride | undefined
  let lastStatus = ''
  let frame = idleFrame

  function display(next: RideFrame) {
    frame = next
    view.draw(next)
    if (!service) return
    seek.value = String(next.seconds)
    const time = next.seconds.toFixed(1) + ' / ' + service.duration.toFixed(1) + ' s'
    if (readout.textContent !== time) readout.textContent = time
    const name = service.calls[next.call].name
    const status = next.phase + '/' + next.call
    if (status !== lastStatus) {
      lastStatus = status
      stationName.textContent = next.phase === 'travel' ? 'Next stop · ' + name : name
      greeting.textContent = next.phase === 'travel' ? '' : service.calls[next.call].greeting
      for (const [index, button] of Array.from(stops.children).entries()) {
        button.setAttribute('aria-current', String(index === next.call))
      }
    }
  }

  function playback(playing: boolean) {
    toggle.textContent = playing ? 'Pause' : frame.phase === 'done' ? 'Ride again' : frame.phase === 'ready' ? 'Depart' : 'Continue'
  }

  function update(railway: Railway) {
    ride?.destroy()
    const result = buildRoute(railway)
    const route = result.route
    view.update(railway, route)
    find('h2').textContent = railway.title
    service = route ? schedule(route, railway.speed) : undefined
    frame = idleFrame
    lastStatus = ''
    toggle.disabled = restart.disabled = seek.disabled = !service
    ride = undefined
    stops.replaceChildren()
    stops.hidden = !service
    if (!service) {
      seek.value = '0'
      stationName.textContent = 'Route needs a connection'
      greeting.textContent = result.issue ?? ''
      readout.textContent = ''
      view.draw(idleFrame)
      playback(false)
      return
    }
    seek.max = String(service.duration)
    for (const [index, call] of service.calls.entries()) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.call = String(index)
      button.textContent = route?.loop && index === service.calls.length - 1 ? 'Return to ' + call.name : call.name
      button.title = coordinate(call.index)
      stops.append(button)
    }
    ride = createRide(service, display, playback, (call, lap) => container.dispatchEvent(new CustomEvent('new-year-railway:arrival', {
      bubbles: true,
      composed: true,
      detail: { station: call.name, tile: coordinate(call.index), lap: lap + 1 },
    })))
    display(idleFrame)
    playback(false)
  }

  find('.turn').addEventListener('click', () => view.orbit(Math.PI / 3), listen)
  find('.zoom-in').addEventListener('click', () => view.zoom(.15), listen)
  find('.zoom-out').addEventListener('click', () => view.zoom(-.15), listen)
  find('.reset-view').addEventListener('click', () => view.resetCamera(), listen)
  toggle.addEventListener('click', () => { if (ride?.playing) ride.pause(); else ride?.play() }, listen)
  restart.addEventListener('click', () => { ride?.seek(0); playback(false) }, listen)
  seek.addEventListener('input', () => { ride?.seek(Number(seek.value)); playback(false) }, listen)
  stops.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-call]')
    if (!target || !service) return
    ride?.seek(service.calls[Number(target.dataset.call)].arrive)
    playback(false)
  }, listen)
  document.addEventListener('visibilitychange', () => { if (document.hidden) ride?.pause() }, listen)
  update(normalize(value))

  return {
    update,
    pause() { ride?.pause() },
    guide(index: number | undefined, trace: boolean) { view.guide(index, trace) },
    destroy() {
      scope.abort()
      ride?.destroy()
      view.destroy()
      root.replaceChildren()
      delete container.dataset.newYearRailway
    },
  }
}
