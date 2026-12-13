import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asPort, coordinate, empty, exitsFrom, indexAt, neighbor, normalize, presets, railPoints, stationTile } from '../src/rail/model.ts'
import { frameAt, passedCalls, schedule } from '../src/rail/ride.ts'
import { buildRoute, openEnds, positionAt, vehiclePose } from '../src/rail/route.ts'
import { embedSnippet, testPage } from '../src/studio/export.ts'
import { packProject, unpackProject } from '../src/studio/project.ts'

test('each layout follows its planned calls and a loop returns to the same point and direction', () => {
  for (const railway of presets.slice(0, -1)) {
    const { route } = buildRoute(railway)
    assert.ok(route)
    const stations = railway.loop ? [...railway.stops, railway.stops[0]] : railway.stops
    assert.deepEqual(route.stops.map(stop => stop.index), stations)
    assert.equal(route.stops[0].distance, 0)
    assert.equal(route.stops.at(-1).distance, route.length)
    for (let i = 1; i < route.samples.length; i++) {
      const step = route.samples[i].distance - route.samples[i - 1].distance
      assert.ok(step > 0 && step < .08)
    }
    if (railway.loop) assert.deepEqual(positionAt(route, 0), positionAt(route, route.length))
  }
})

test('crossings stay independent and a switch only connects the common port to a branch', () => {
  assert.deepEqual(exitsFrom({ kind: 'crossing', turn: 0 }, 0), [2])
  assert.deepEqual(exitsFrom({ kind: 'crossing', turn: 0 }, 1), [3])
  assert.deepEqual(exitsFrom({ kind: 'switch', turn: 0 }, 0), [2, 1])
  assert.deepEqual(exitsFrom({ kind: 'switch', turn: 0 }, 2), [0])
  assert.deepEqual(exitsFrom({ kind: 'switch', turn: 1 }, 1), [3, 2])
  assert.equal(asPort(4), 0)
  assert.equal(neighbor(indexAt(6, 3), 1), undefined)
  assert.deepEqual(railPoints(0, 1).at(-1), { x: .5, z: 0 })
})

test('an open branch can end at its halt and a broken loop explains the missing connection', () => {
  const branch = presets[1]
  assert.equal(openEnds(branch), 1)
  assert.equal(coordinate(buildRoute(branch).route.stops.at(-1).index), 'C4')
  assert.ok(buildRoute({ ...branch, loop: true }).issue)
  const original = presets[0]
  const tiles = original.tiles.map((tile, index) => index === indexAt(1, 5) ? empty : tile)
  const broken = { ...original, tiles }
  assert.equal(openEnds(broken), 2)
  assert.match(buildRoute(broken).issue, /route back/)
  assert.match(buildRoute(presets.at(-1)).issue, /two stations/)
})

test('the ride pauses at the station and reports each actual arrival once', () => {
  const railway = presets[0]
  const service = schedule(buildRoute(railway).route, railway.speed)
  const stop = service.calls[1]
  assert.equal(frameAt(service, 0).phase, 'ready')
  assert.equal(frameAt(service, stop.arrive - .1).phase, 'travel')
  assert.equal(frameAt(service, stop.arrive).phase, 'station')
  assert.equal(frameAt(service, stop.arrive + .8).distance, stop.distance)
  assert.equal(frameAt(service, stop.leave + .1).phase, 'travel')
  assert.deepEqual(passedCalls(service, 0, stop.arrive).map(entry => entry.call.name), [stop.name])
  assert.deepEqual(passedCalls(service, stop.arrive, stop.leave), [])
  assert.equal(frameAt(service, stop.arrive + service.duration).lap, 1)
  const branch = schedule(buildRoute(presets[1]).route, 1.35)
  assert.equal(frameAt(branch, branch.duration * 2).phase, 'done')
})

test('a short starting terminal keeps coaches within the connected rail footprint', () => {
  const blank = presets.at(-1)
  const tiles = [...blank.tiles]
  tiles[0] = stationTile(0, 'First stop', '')
  tiles[7] = stationTile(0, 'End of line', '')
  const { route } = buildRoute({ ...blank, tiles, stops: [0, 7], loop: false })
  assert.equal(route.samples[0].distance, -.5)
  assert.ok(vehiclePose(route, 0, 0))
  assert.equal(vehiclePose(route, 0, 1), undefined)
  assert.ok(vehiclePose(route, route.length, 2))
})

test('project normalization keeps only station stops and round-trips the editable board', () => {
  const source = presets[1]
  const design = normalize({ ...source, stops: [49, 0, source.stops[0], source.stops[0], source.stops[1]], speed: 99 })
  assert.deepEqual(design.stops, source.stops.slice(0, 2))
  assert.equal(design.speed, 2.6)
  assert.deepEqual(unpackProject(packProject(source)), source)
  assert.throws(() => unpackProject('{}'), /project JSON/)
})

test('the embed snippet escapes ampersands and the test HTML can carry script source', () => {
  assert.match(embedSnippet('/assets/railway.js?v=1&line=2', 'winter-train'), /v=1&amp;line=2" data-target="#winter-train"/)
  assert.throws(() => embedSnippet('/assets/railway.js', 'id with spaces'), /element ID/)
  assert.match(testPage('window.ready=true'), /<script data-target="#railway-mount">window.ready=true<\/script>/)
})
