import { center, liveries, railPoints, side, tileLines, type Railway } from '../rail/model'
import { vehiclePose, type Route } from '../rail/route'
import type { RideFrame } from '../rail/ride'
import { idleFrame, type RailView } from './types'

export function createPlan(canvas: HTMLCanvasElement): RailView {
  const pen = canvas.getContext('2d')!
  let railway: Railway | undefined
  let route: Route | undefined
  let frame = idleFrame
  let selected: number | undefined
  let visible = false
  let zoom = 1
  let angle = 0
  let width = 0
  let height = 0
  let dpr = 1
  const scale = () => Math.min(width, height) * zoom / 9.2

  function tree(x: number, z: number, size: number) {
    pen.fillStyle = '#527568'
    pen.beginPath()
    pen.moveTo(x, z - size)
    pen.lineTo(x + size * .72, z + size * .75)
    pen.lineTo(x - size * .72, z + size * .75)
    pen.closePath()
    pen.fill()
    pen.fillStyle = '#ddece8'
    pen.beginPath()
    pen.moveTo(x, z - size)
    pen.lineTo(x + size * .50, z + size * .28)
    pen.lineTo(x - size * .43, z + size * .14)
    pen.closePath()
    pen.fill()
  }

  function render() {
    if (!railway || !width || !height) return
    const zoomed = scale()
    pen.setTransform(dpr, 0, 0, dpr, 0, 0)
    pen.clearRect(0, 0, width, height)
    pen.translate(width / 2, height / 2)
    pen.scale(zoomed, zoomed)
    pen.rotate(angle)
    pen.fillStyle = '#607e76'
    pen.beginPath()
    pen.roundRect(-3.78, -3.63, 7.56, 7.55, .28)
    pen.fill()
    pen.fillStyle = '#d0b183'
    pen.beginPath()
    pen.roundRect(-3.74, -3.72, 7.48, 7.49, .28)
    pen.fill()
    pen.fillStyle = '#edf6f3'
    pen.beginPath()
    pen.roundRect(-3.69, -3.69, 7.38, 7.38, .25)
    pen.fill()
    for (const [index, tile] of railway.tiles.entries()) {
      const { x, z } = center(index)
      pen.save()
      pen.translate(x, z)
      if (selected !== undefined) {
        pen.strokeStyle = '#a0b7ae'
        pen.lineWidth = .011
        pen.strokeRect(-.5, -.5, 1, 1)
      }
      if (tile.kind === 'fir') {
        tree(-.18, -.07, .27)
        tree(.17, .15, .20)
        tree(.22, -.21, .16)
      }
      for (const pair of tileLines(tile)) {
        const points = railPoints(...pair, 12)
        pen.beginPath()
        for (const [i, p] of points.entries()) { if (!i) pen.moveTo(p.x, p.z); else pen.lineTo(p.x, p.z) }
        pen.lineWidth = .24
        pen.strokeStyle = '#647b7a'
        pen.stroke()
        pen.strokeStyle = '#a7b3b0'
        pen.lineWidth = .165
        pen.stroke()
        for (let i = 1; i < 12; i += 2) {
          const current = points[i]
          const a = points[i - 1]
          const b = points[i + 1]
          pen.save()
          pen.translate(current.x, current.z)
          pen.rotate(Math.atan2(b.z - a.z, b.x - a.x))
          pen.fillStyle = '#806e5b'
          pen.fillRect(-.017, -.128, .034, .256)
          pen.restore()
        }
      }
      if (tile.kind === 'station' || tile.kind === 'cottage') {
        const station = tile.kind === 'station'
        pen.rotate(tile.turn * Math.PI / 2)
        const building = station ? -.345 : 0
        pen.fillStyle = station ? '#53766e' : '#aa6b5b'
        pen.beginPath()
        pen.roundRect(building - .137, -.29, .274, .58, .049)
        pen.fill()
        pen.strokeStyle = '#f0d195'
        pen.lineWidth = .039
        pen.beginPath()
        pen.moveTo(building, -.234)
        pen.lineTo(building, .234)
        pen.stroke()
      }
      if (index === selected) {
        pen.setTransform(dpr, 0, 0, dpr, 0, 0)
        pen.translate(width / 2, height / 2)
        pen.scale(zoomed, zoomed)
        pen.rotate(angle)
        pen.strokeStyle = '#ad612f'
        pen.lineWidth = .035
        pen.strokeRect(x - .486, z - .486, .972, .972)
      }
      pen.restore()
    }

    if (visible && route) {
      pen.lineWidth = .032
      pen.strokeStyle = '#cc9148'
      pen.beginPath()
      const path = route.samples.filter(point => point.distance >= 0)
      path.forEach((point, index) => { if (!index) pen.moveTo(point.x, point.z); else pen.lineTo(point.x, point.z) })
      pen.stroke()
    }
    if (route) {
      const style = liveries[railway.livery]
      for (let vehicle = 2; vehicle >= 0; vehicle--) {
        const point = vehiclePose(route, frame.distance, vehicle)
        if (!point) continue
        pen.save()
        pen.translate(point.x, point.z)
        pen.rotate(-point.heading)
        pen.fillStyle = '#435754'
        pen.fillRect(-.139, -.24, .278, .50)
        pen.fillStyle = vehicle === 0 ? style.engine : style.carriage
        pen.beginPath()
        pen.roundRect(-.115, -.252, .230, .515, .055)
        pen.fill()
        pen.fillStyle = style.trim
        pen.fillRect(-.067, vehicle === 0 ? .164 : -.110, .134, .090)
        pen.restore()
      }
    }
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect()
    if (bounds.width === width && bounds.height === height) return
    width = bounds.width
    height = bounds.height
    dpr = Math.min(window.devicePixelRatio || 1, 1.75)
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    render()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {
    mode: 'plan',
    update(next, track) { railway = next; route = track; render() },
    draw(next: RideFrame) { frame = next; render() },
    guide(index, trace) { selected = index; visible = trace; render() },
    orbit(amount) { angle += amount; render() },
    zoom(amount) { zoom = Math.max(.73, Math.min(1.7, zoom + amount)); render() },
    resetCamera() { zoom = 1; angle = 0; render() },
    hit(x, y) {
      const bounds = canvas.getBoundingClientRect()
      if (!scale()) return undefined
      const px = (x - bounds.left - width / 2) / scale()
      const pz = (y - bounds.top - height / 2) / scale()
      const col = Math.floor(px * Math.cos(angle) + pz * Math.sin(angle) + side / 2)
      const row = Math.floor(pz * Math.cos(angle) - px * Math.sin(angle) + side / 2)
      return col < 0 || col >= side || row < 0 || row >= side ? undefined : row * side + col
    },
    destroy() { observer.disconnect() },
  }
}
