export const side = 7
export const tileCount = side * side
export const maxStops = 10
export const kinds = {
  empty: 'Clear tile', straight: 'Straight', curve: 'Curve', switch: 'Switch',
  crossing: 'Crossing', station: 'Station', fir: 'Fir grove', cottage: 'Cottage',
} as const
export const liveries = {
  cranberry: { label: 'Cranberry', engine: '#a43e42', carriage: '#487c64', trim: '#e5b469' },
  spruce: { label: 'Spruce', engine: '#2a695a', carriage: '#bb925b', trim: '#f5cb7f' },
  midnight: { label: 'Midnight', engine: '#40598b', carriage: '#926254', trim: '#eac595' },
} as const
export type Kind = keyof typeof kinds
export type Livery = keyof typeof liveries
export type Port = 0 | 1 | 2 | 3
export type Tile = { kind: Kind; turn: Port; name?: string; greeting?: string }
export type Railway = { title: string; tiles: Tile[]; stops: number[]; loop: boolean; speed: number; livery: Livery }
export type Point = { x: number; z: number }
export type Pair = [Port, Port]

export const ports = [0, 1, 2, 3] as const
export const compass = ['North', 'East', 'South', 'West']
const lines: Partial<Record<Kind, Pair[]>> = {
  straight: [[0, 2]], station: [[0, 2]], curve: [[0, 1]],
  switch: [[0, 2], [0, 1]], crossing: [[0, 2], [1, 3]],
}
const vectors: Point[] = [{ x: 0, z: -.5 }, { x: .5, z: 0 }, { x: 0, z: .5 }, { x: -.5, z: 0 }]
export const empty: Tile = { kind: 'empty', turn: 0 }
export const indexAt = (col: number, row: number) => row * side + col
export const opposite = (port: Port) => ((port + 2) % 4) as Port
export const asPort = (turn: number) => ((turn % 4 + 4) % 4) as Port
export const coordinate = (index: number) => String.fromCharCode(65 + index % side) + (Math.floor(index / side) + 1)

export function center(index: number): Point {
  return { x: index % side - (side - 1) / 2, z: Math.floor(index / side) - (side - 1) / 2 }
}

export function neighbor(index: number, exit: Port) {
  const col = index % side + vectors[exit].x * 2
  const row = Math.floor(index / side) + vectors[exit].z * 2
  return col < 0 || col >= side || row < 0 || row >= side ? undefined : indexAt(col, row)
}

export function tileLines(tile: Tile): Pair[] {
  return (lines[tile.kind] ?? []).map(([start, end]) => [asPort(start + tile.turn), asPort(end + tile.turn)])
}

export function exitsFrom(tile: Tile, incoming: Port) {
  return tileLines(tile).flatMap(([start, end]) => start === incoming ? [end] : end === incoming ? [start] : [])
}

export function railPoints(from: Port, to: Port, samples = 14): Point[] {
  const a = vectors[from]
  const b = vectors[to]
  const straight = opposite(from) === to
  return Array.from({ length: samples + 1 }, (_, step) => {
    const t = step / samples
    const l = 1 - t
    return straight ? { x: a.x * l + b.x * t, z: a.z * l + b.z * t } :
      { x: a.x * l * l + b.x * t * t, z: a.z * l * l + b.z * t * t }
  })
}

export function stationTile(turn: Port, name: string, greeting: string): Tile {
  return { kind: 'station', turn, name, greeting }
}

function rectangle(tiles: Tile[], left: number, top: number, right: number, bottom: number) {
  for (let col = left + 1; col < right; col++) {
    tiles[indexAt(col, top)] = { kind: 'straight', turn: 1 }
    tiles[indexAt(col, bottom)] = { kind: 'straight', turn: 1 }
  }
  for (let row = top + 1; row < bottom; row++) {
    tiles[indexAt(left, row)] = { kind: 'straight', turn: 0 }
    tiles[indexAt(right, row)] = { kind: 'straight', turn: 0 }
  }
  tiles[indexAt(left, top)] = { kind: 'curve', turn: 1 }
  tiles[indexAt(right, top)] = { kind: 'curve', turn: 2 }
  tiles[indexAt(right, bottom)] = { kind: 'curve', turn: 3 }
  tiles[indexAt(left, bottom)] = { kind: 'curve', turn: 0 }
}

function village(branch = false): Railway {
  const tiles = Array<Tile>(tileCount).fill(empty)
  rectangle(tiles, 0, 1, 6, 5)
  const home = indexAt(3, 5)
  const lights = indexAt(6, 3)
  const square = indexAt(3, 1)
  const stops = [home, lights, square]
  tiles[home] = stationTile(1, 'Evergreen Depot', 'All aboard for a bright new year.')
  tiles[lights] = stationTile(0, 'Frost Crossing', 'May every turn bring a little wonder.')
  tiles[square] = stationTile(1, 'Lantern Square', 'Happy New Year from the winter line!')
  for (const [col, row] of [[1, 2], [4, 2], [5, 3], [1, 4], [4, 4], [0, 6], [6, 0]]) {
    tiles[indexAt(col, row)] = { kind: 'fir', turn: 0 }
  }
  tiles[indexAt(2, 3)] = { kind: 'cottage', turn: 1 }
  tiles[indexAt(4, 3)] = { kind: 'cottage', turn: 0 }
  if (branch) {
    const end = indexAt(2, 3)
    tiles[indexAt(0, 3)] = { kind: 'switch', turn: 0 }
    tiles[indexAt(1, 3)] = { kind: 'straight', turn: 1 }
    tiles[end] = stationTile(1, 'Candlewood Halt', 'The best journeys end among friends.')
    stops.push(end)
  }
  return { title: branch ? 'Candlewood Branch' : 'The Winter Line', tiles, stops, loop: !branch, speed: 1.35, livery: branch ? 'spruce' : 'cranberry' }
}

function ridge(): Railway {
  const tiles = Array<Tile>(tileCount).fill(empty)
  rectangle(tiles, 1, 0, 5, 6)
  for (const [col, row] of [[2, 1], [4, 2], [2, 4], [4, 4], [4, 5], [0, 0], [6, 6]]) tiles[indexAt(col, row)] = { kind: 'fir', turn: 0 }
  tiles[indexAt(3, 2)] = { kind: 'cottage', turn: 1 }
  tiles[indexAt(3, 4)] = { kind: 'cottage', turn: 0 }
  const stops = [indexAt(3, 6), indexAt(1, 3), indexAt(3, 0), indexAt(5, 3)]
  for (const [index, turn, name, greeting] of [
    [stops[0], 1, 'Snowcap Depot', 'Wrap up warm for the winter ride.'],
    [stops[1], 0, 'Holly Bend', 'Wishing you a year full of good company.'],
    [stops[2], 1, 'North Star', 'Keep a bright light for the road ahead.'],
    [stops[3], 0, 'Silverbell', 'Here’s to a sparkling new year.'],
  ] as const) tiles[index] = stationTile(turn, name, greeting)
  return { title: 'North Star Circuit', tiles, stops, loop: true, speed: 1.55, livery: 'midnight' }
}

export const defaultRailway = village()
export const presets: Railway[] = [defaultRailway, village(true), ridge(), {
  ...defaultRailway, title: 'Untitled Winter Railway', tiles: Array<Tile>(tileCount).fill(empty), stops: [],
}]

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

const keyOf = <T extends object>(table: T, key: unknown): key is keyof T => typeof key === 'string' && Object.hasOwn(table, key)
const text = (value: unknown, fallback: string, size: number) => typeof value === 'string'
  ? Array.from(value.replace(/\s+/gu, ' ').trim()).slice(0, size).join('') || fallback : fallback

export function normalize(value: unknown): Railway {
  const input = record(value)
  const rawTiles = Array.isArray(input.tiles) ? input.tiles : defaultRailway.tiles
  const tiles = Array.from({ length: tileCount }, (_, index): Tile => {
    const tile = record(rawTiles[index])
    const kind = keyOf(kinds, tile.kind) ? tile.kind : 'empty'
    const turn = typeof tile.turn === 'number' && Number.isInteger(tile.turn) ? asPort(tile.turn) : 0
    return kind === 'station' ? stationTile(turn, text(tile.name, 'Station ' + coordinate(index), 28), text(tile.greeting, '', 120)) : { kind, turn }
  })
  const requested = Array.isArray(input.stops) ? input.stops : defaultRailway.stops
  const stops = [...new Set(requested.filter((index): index is number =>
    typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < tileCount && tiles[index].kind === 'station',
  ))].slice(0, maxStops)
  return {
    title: text(input.title, defaultRailway.title, 64),
    tiles, stops,
    loop: input.loop !== false,
    speed: typeof input.speed === 'number' && Number.isFinite(input.speed) ? Math.min(2.6, Math.max(.65, input.speed)) : defaultRailway.speed,
    livery: keyOf(liveries, input.livery) ? input.livery : defaultRailway.livery,
  }
}
