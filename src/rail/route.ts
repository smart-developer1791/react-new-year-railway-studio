import { center, exitsFrom, neighbor, opposite, railPoints, tileLines, type Point, type Port, type Railway } from './model.ts'

type Hop = { index: number; incoming: Port; next: number; called: boolean; from?: Hop; previousExit?: Port }
export type Stop = { index: number; name: string; greeting: string; distance: number }
export type Sample = Point & { distance: number }
export type Route = { samples: Sample[]; stops: Stop[]; cells: number[]; length: number; loop: boolean }
export type RouteResult = { route: Route; issue?: never } | { route?: never; issue: string }

function search(railway: Railway, requested: number[], start: Port) {
  const queue: Hop[] = [{ index: requested[0], incoming: start, next: 1, called: true }]
  const seen = new Set([requested[0] + '/' + start + '/1'])
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const hop = queue[cursor]
    for (const exit of exitsFrom(railway.tiles[hop.index], hop.incoming)) {
      const index = neighbor(hop.index, exit)
      const incoming = opposite(exit)
      if (index === undefined || !exitsFrom(railway.tiles[index], incoming).length) continue
      const returning = railway.loop && hop.next === requested.length - 1
      const called = index === requested[hop.next] && (!returning || incoming === start)
      const next = hop.next + Number(called)
      const key = index + '/' + incoming + '/' + next
      if (seen.has(key)) continue
      seen.add(key)
      const visited: Hop = { index, incoming, next, called, from: hop, previousExit: exit }
      if (next === requested.length) return visited
      queue.push(visited)
    }
  }
  return undefined
}

function approach(railway: Railway, first: Hop, origin: Sample) {
  const approach: Sample[] = []
  let index = first.index
  let entering = exitsFrom(railway.tiles[index], first.incoming)[0]
  let leaving = first.incoming
  let anchor = origin
  for (let tile = 0; tile < 3; tile++) {
    const position = center(index)
    const points = railPoints(entering, leaving)
    for (const point of points.slice(tile === 0 ? (points.length - 1) / 2 : 0)) {
      const x = position.x + point.x
      const z = position.z + point.z
      const step = Math.hypot(anchor.x - x, anchor.z - z)
      if (step < 1e-8) continue
      anchor = { x, z, distance: anchor.distance - step }
      approach.push(anchor)
    }
    const next = neighbor(index, leaving)
    if (next === undefined) break
    const entry = opposite(leaving)
    const nextExit = exitsFrom(railway.tiles[next], entry)[0]
    if (nextExit === undefined) break
    index = next
    entering = entry
    leaving = nextExit
  }
  return approach.reverse()
}

function pathFor(finish: Hop, railway: Railway): Route {
  const hops: Hop[] = []
  for (let current: Hop | undefined = finish; current; current = current.from) hops.push(current)
  hops.reverse()
  const samples: Sample[] = []
  const stops: Stop[] = []
  let distance = 0
  for (let i = 0; i < hops.length; i++) {
    const hop = hops[i]
    const tile = railway.tiles[hop.index]
    const exit = hops[i + 1]?.previousExit ?? exitsFrom(tile, hop.incoming)[0]
    const points = railPoints(hop.incoming, exit)
    const middle = (points.length - 1) / 2
    const first = i === 0 ? middle : 0
    const last = i === hops.length - 1 ? middle : points.length - 1
    const position = center(hop.index)
    for (let j = first; j <= last; j++) {
      const point = { x: position.x + points[j].x, z: position.z + points[j].z }
      const prior = samples.at(-1)
      const moved = prior ? Math.hypot(point.x - prior.x, point.z - prior.z) : 0
      distance += moved
      if (!prior || moved > 1e-8) samples.push({ ...point, distance })
      if (j === middle && hop.called) stops.push({
        index: hop.index, name: tile.name!, greeting: tile.greeting ?? '', distance,
      })
    }
  }
  const path = railway.loop ? samples : [...approach(railway, hops[0], samples[0]), ...samples]
  return { samples: path, stops, cells: hops.map(hop => hop.index), length: distance, loop: railway.loop }
}

export function buildRoute(railway: Railway): RouteResult {
  if (railway.stops.length < 2) return { issue: 'Add two stations to the stopping order.' }
  const [first, ...others] = railway.stops
  const pair = tileLines(railway.tiles[first])[0]
  const requested = railway.loop ? [first, ...others, first] : railway.stops
  const routes = pair.map(start => search(railway, requested, start)).filter(hop => hop !== undefined)
    .map(hop => pathFor(hop, railway)).sort((a, b) => a.length - b.length)
  if (routes[0]) return { route: routes[0] }
  return { issue: railway.loop
    ? 'Connect the stops in order and give the train a route back to the first station.'
    : 'Connect the selected stops with rails that meet in the direction of travel.' }
}

export function openEnds(railway: Railway) {
  return railway.tiles.reduce((count, tile, index) => {
    const active = new Set(tileLines(tile).flat())
    for (const port of active) {
      const next = neighbor(index, port)
      if (next === undefined || !exitsFrom(railway.tiles[next], opposite(port)).length) count++
    }
    return count
  }, 0)
}

export function positionAt(route: Route, distance: number) {
  const points = route.samples
  const length = route.length
  const position = route.loop ? (distance % length + length) % length : Math.max(points[0].distance, Math.min(distance, length))
  let left = 0
  let right = points.length - 1
  while (left + 1 < right) {
    const mid = (left + right) >> 1
    if (points[mid].distance <= position) left = mid
    else right = mid
  }
  const a = points[left]
  const b = points[right]
  const along = (position - a.distance) / (b.distance - a.distance)
  return {
    x: a.x + (b.x - a.x) * along,
    z: a.z + (b.z - a.z) * along,
    heading: Math.atan2(b.x - a.x, b.z - a.z),
  }
}

export function vehiclePose(route: Route, engineDistance: number, car: number) {
  const distance = engineDistance - car * .57
  if (!route.loop && car > 0 && distance - .26 < route.samples[0].distance) return undefined
  return positionAt(route, distance)
}
