import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarClock, Code2, FlaskConical, FolderOpen, MapPin, Redo2, RotateCw, Settings2, TrainFront, Undo2 } from 'lucide-react'
import {
  asPort, compass, coordinate, empty, kinds, maxStops, presets, stationTile, tileLines,
  type Port, type Railway, type Tile,
} from './rail/model'
import { buildRoute, openEnds } from './rail/route'
import { mountRailway } from './runtime/widget'
import { useHistory } from './studio/history'
import { saveDraft } from './studio/project'
import { ExportDialog, ProjectDialog, SettingsDialog, StationDialog, TestDialog, TimetableDialog } from './ui/Dialogs'
import { ToolRack, type Tool } from './ui/ToolRack'

type Panel = 'project' | 'test' | 'export' | 'settings' | 'station' | 'timetable'

export default function App() {
  const { railway, change, undo, redo, canUndo, canRedo } = useHistory()
  const [panel, setPanel] = useState<Panel | null>(null)
  const [tool, setTool] = useState<Tool>('inspect')
  const [turn, setTurn] = useState<Port>(0)
  const [tile, setTile] = useState<number>()
  const [trace, setTrace] = useState(false)
  const surface = useRef<HTMLDivElement>(null)
  const serviceStatus = useRef<HTMLParagraphElement>(null)
  const stage = useRef<ReturnType<typeof mountRailway>>(null)
  const mountedRailway = useRef(railway)
  const onPick = useRef<(index: number) => void>(() => undefined)
  const result = useMemo(() => buildRoute(railway), [railway])
  const ends = useMemo(() => openEnds(railway), [railway])
  const selected = tile === undefined ? undefined : railway.tiles[tile]
  const connections = selected ? tileLines(selected) : []

  function replace(index: number, next: Tile) {
    const tiles = railway.tiles.map((tile, position) => position === index ? next : tile)
    let stops = railway.stops
    if (next.kind !== 'station') stops = stops.filter(stop => stop !== index)
    if (next.kind === 'station' && railway.tiles[index].kind !== 'station' && stops.length < maxStops) stops = [...stops, index]
    change({ ...railway, tiles, stops })
  }

  function place(index: number) {
    if (tool === 'inspect') return
    const old = railway.tiles[index]
    const next = tool === 'empty' ? empty : tool === 'station'
      ? stationTile(turn, old.name ?? 'Station ' + coordinate(index), old.greeting ?? 'Happy New Year from the winter line.')
      : { kind: tool, turn }
    replace(index, next)
  }

  useEffect(() => {
    const mounted = mountRailway(surface.current!, mountedRailway.current, { studio: true, onPick: index => onPick.current(index) })
    stage.current = mounted
    return () => { mounted.destroy(); stage.current = null }
  }, [])

  useEffect(() => {
    onPick.current = index => { setTile(index); place(index) }
  })

  useEffect(() => {
    if (mountedRailway.current !== railway) {
      stage.current?.update(railway)
      mountedRailway.current = railway
    }
    saveDraft(railway)
  }, [railway])

  useEffect(() => { stage.current?.guide(tile, trace) }, [tile, trace, railway])

  function open(next: Panel) {
    if ((next === 'test' || next === 'export') && result.issue) { serviceStatus.current?.focus(); return }
    stage.current?.pause()
    setPanel(next)
  }

  function load(next: Railway) {
    setTile(undefined)
    setTool('inspect')
    change(next)
  }

  const close = () => setPanel(null)
  const routeStatus = result.route
    ? railway.stops.length + ' scheduled stops · ' + ends + ' open ' + (ends === 1 ? 'end' : 'ends')
    : result.issue

  return <>
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <span className="brand-mark"><TrainFront size={22} aria-hidden="true" /></span>
          <h1>New Year <span>Railway Studio</span></h1>
        </div>
        <div className="top-actions">
          <button type="button" className="button quiet" onClick={() => open('project')}>
            <FolderOpen size={17} aria-hidden="true" /> Project
          </button>
          <button type="button" className="button" onClick={() => open('test')}>
            <FlaskConical size={17} aria-hidden="true" /> Test embed
          </button>
          <button type="button" className="button primary" onClick={() => open('export')}>
            <Code2 size={17} aria-hidden="true" /> Export ride
          </button>
        </div>
      </div>
    </header>

    <main className="workspace">
      <div className="line-heading">
        <h2>{railway.title}</h2>
        <div className="line-actions">
          <select aria-label="Load layout preset" value="" onChange={event => {
            if (event.currentTarget.value) load(presets[Number(event.currentTarget.value) - 1])
          }}>
            <option value="">Load a layout</option>
            {presets.map((preset, index) => <option key={preset.title} value={index + 1}>
              {index === presets.length - 1 ? 'Blank board' : preset.title}
            </option>)}
          </select>
          <button type="button" className="button" onClick={() => open('timetable')}>
            <CalendarClock size={17} aria-hidden="true" /> Timetable
          </button>
          <button type="button" className="icon-button" aria-label="Railway settings" title="Railway settings" onClick={() => open('settings')}>
            <Settings2 size={17} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="layout">
        <ToolRack tool={tool} turn={turn} choose={setTool} rotate={() => setTurn(asPort(turn + 1))} />
        <section className="model" aria-label="Railway preview"><div ref={surface} /></section>
      </div>

      <section className="bench" aria-label="Tile controls">
        <div className="tile-tools">
          <label className="tile-picker">Tile
            <select aria-label="Select tile" value={tile ?? ''} onChange={event =>
              setTile(event.currentTarget.value === '' ? undefined : Number(event.currentTarget.value))}>
              <option value="">Choose tile</option>
              {railway.tiles.map((item, index) => <option key={index} value={index}>{coordinate(index)} · {item.name ?? kinds[item.kind]}</option>)}
            </select>
          </label>
          <button className="button" type="button" disabled={tile === undefined || tool === 'inspect'} onClick={() => { if (tile !== undefined) place(tile) }}>
            Place piece
          </button>
          <button type="button" className="icon-button" disabled={!selected || selected.kind === 'empty'} aria-label="Rotate selected tile"
            title="Rotate selected tile" onClick={() => { if (tile !== undefined && selected) replace(tile, { ...selected, turn: asPort(selected.turn + 1) }) }}>
            <RotateCw size={17} aria-hidden="true" />
          </button>
          {selected?.kind === 'station' && <button className="button" type="button" onClick={() => open('station')}>
            <MapPin size={16} aria-hidden="true" /> Edit station
          </button>}
        </div>
        <div className="bench-actions">
          <label className="check"><input type="checkbox" checked={trace} disabled={!result.route}
            onChange={event => setTrace(event.currentTarget.checked)} /> Trace route</label>
          <button type="button" className="icon-button" disabled={!canUndo} aria-label="Undo edit" title="Undo edit" onClick={undo}>
            <Undo2 size={17} aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" disabled={!canRedo} aria-label="Redo edit" title="Redo edit" onClick={redo}>
            <Redo2 size={17} aria-hidden="true" />
          </button>
        </div>
        <p className="tile-hint">{connections.length ? connections.map(pair => pair.map(port => compass[port]).join(' ↔ ')).join(' · ')
          : tool === 'inspect' ? 'Click a tile to inspect it. Drag the model to turn the view.'
            : 'Click the board to place ' + kinds[tool].toLowerCase() + '.'}</p>
        <p className="service-status" ref={serviceStatus} tabIndex={-1} data-ready={!!result.route} role="status">{routeStatus}</p>
      </section>
    </main>
    {panel === 'settings' && <SettingsDialog railway={railway} close={close} change={change} />}
    {panel === 'station' && tile !== undefined && <StationDialog railway={railway} index={tile} close={close} change={change} />}
    {panel === 'timetable' && <TimetableDialog railway={railway} close={close} change={change} />}
    {panel === 'project' && <ProjectDialog railway={railway} close={close} load={load} />}
    {panel === 'test' && <TestDialog railway={railway} close={close} />}
    {panel === 'export' && <ExportDialog railway={railway} close={close} />}
  </>
}
