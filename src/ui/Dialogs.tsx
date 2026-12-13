import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Copy, FileDown, Plus, Upload, X } from 'lucide-react'
import { scriptFile } from '../runtime/integration'
import { coordinate, liveries, maxStops, normalize, type Railway, type Livery } from '../rail/model'
import { download, embedSnippet, makeScript, scriptPath, targetId, testPage } from '../studio/export'
import { packProject, unpackProject } from '../studio/project'

type Props = { railway: Railway; close: () => void }

function Dialog({ title, children, close, wide }: {
  title: string; children: ReactNode; close: () => void; wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" className={wide ? 'dialog wide' : 'dialog'} onCancel={close}>
    <header className="dialog-header">
      <h2 id="dialog-title">{title}</h2>
      <button className="icon-button" type="button" onClick={close} aria-label="Close dialog">
        <X size={20} aria-hidden="true" />
      </button>
    </header>
    {children}
  </dialog>
}

export function SettingsDialog({ railway, close, change }: Props & { change: (railway: Railway) => void }) {
  const [draft, setDraft] = useState(railway)
  return <Dialog title="Railway settings" close={close}>
    <form className="dialog-body" onSubmit={event => {
      event.preventDefault()
      if (!draft.title.trim()) return
      change(normalize(draft))
      close()
    }}>
      <label className="field">Railway title
        <input required value={draft.title} maxLength={64} onChange={event => setDraft({ ...draft, title: event.currentTarget.value })} />
      </label>
      <div className="pair">
        <div className="field">
          <label htmlFor="settings-livery">Train colors</label>
          <select id="settings-livery" value={draft.livery} onChange={event => setDraft({ ...draft, livery: event.currentTarget.value as Livery })}>
            {Object.entries(liveries).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="settings-speed">Speed <span className="speed-value">{draft.speed.toFixed(2)} tiles/s</span></label>
          <input id="settings-speed" type="range" min=".65" max="2.6" step=".05" value={draft.speed}
            onChange={event => setDraft({ ...draft, speed: Number(event.currentTarget.value) })} />
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={draft.loop} onChange={event => setDraft({ ...draft, loop: event.currentTarget.checked })} />
        Return to the first station and repeat
      </label>
      <div className="dialog-actions">
        <button className="button primary" type="submit" disabled={!draft.title.trim()}>Apply settings</button>
      </div>
    </form>
  </Dialog>
}

export function StationDialog({ railway, index, close, change }: Props & { index: number; change: (railway: Railway) => void }) {
  const tile = railway.tiles[index]
  const [name, setName] = useState(tile.name ?? '')
  const [greeting, setGreeting] = useState(tile.greeting ?? '')
  return <Dialog title={'Station ' + coordinate(index)} close={close}>
    <form className="dialog-body" onSubmit={event => {
      event.preventDefault()
      if (!name.trim()) return
      const tiles = railway.tiles.map((item, position) => position === index ? { ...item, name, greeting } : item)
      change(normalize({ ...railway, tiles }))
      close()
    }}>
      <label className="field">Station name
        <input required maxLength={28} value={name} onChange={event => setName(event.currentTarget.value)} />
      </label>
      <label className="field">Arrival greeting
        <textarea rows={3} maxLength={120} value={greeting} onChange={event => setGreeting(event.currentTarget.value)} />
      </label>
      <div className="dialog-actions"><button type="submit" className="button primary" disabled={!name.trim()}>Save station</button></div>
    </form>
  </Dialog>
}

export function TimetableDialog({ railway, close, change }: Props & { change: (railway: Railway) => void }) {
  const [order, setOrder] = useState(railway.stops)
  const [candidate, setCandidate] = useState('')
  const available = railway.tiles.flatMap((tile, index) => tile.kind === 'station' && !order.includes(index) ? [index] : [])
  const selected = available.find(index => String(index) === candidate) ?? available[0]

  function reorder(position: number, step: number) {
    const next = [...order]
    const stop = next[position]
    next[position] = next[position + step]
    next[position + step] = stop
    setOrder(next)
  }

  return <Dialog title="Stopping order" close={close}>
    <form className="dialog-body" onSubmit={event => {
      event.preventDefault()
      change({ ...railway, stops: order })
      close()
    }}>
      {order.length > 0 && <ol className="stop-order">
        {order.map((index, position) => <li key={index}>
          <span><strong>{railway.tiles[index].name}</strong> <small>{coordinate(index)}</small></span>
          <button type="button" className="icon-button" disabled={position === 0} aria-label={'Move ' + railway.tiles[index].name + ' earlier'}
            onClick={() => reorder(position, -1)}><ChevronUp size={18} aria-hidden="true" /></button>
          <button type="button" className="icon-button" disabled={position === order.length - 1} aria-label={'Move ' + railway.tiles[index].name + ' later'}
            onClick={() => reorder(position, 1)}><ChevronDown size={18} aria-hidden="true" /></button>
          <button type="button" className="icon-button" aria-label={'Remove ' + railway.tiles[index].name + ' from the route'}
            onClick={() => setOrder(order.filter(stop => stop !== index))}><X size={18} aria-hidden="true" /></button>
        </li>)}
      </ol>}
      {!order.length && <p>Choose the first station for the ride.</p>}
      {!!available.length && order.length < maxStops && <div className="add-stop">
        <div className="field">
          <label htmlFor="unscheduled">Unscheduled station</label>
          <select id="unscheduled" value={String(selected)} onChange={event => setCandidate(event.currentTarget.value)}>
            {available.map(index => <option key={index} value={index}>{railway.tiles[index].name} · {coordinate(index)}</option>)}
          </select>
        </div>
        <button type="button" className="button" onClick={() => { setOrder([...order, selected]); setCandidate('') }}>
          <Plus size={16} aria-hidden="true" /> Add stop
        </button>
      </div>}
      <div className="dialog-actions"><button type="submit" className="button primary">Apply order</button></div>
    </form>
  </Dialog>
}

export function ProjectDialog({ railway, close, load }: Props & { load: (railway: Railway) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  return <Dialog title="Project files" close={close}>
    <div className="dialog-body">
      <p>Save the layout, stopping order, and train settings, or open a project you saved earlier.</p>
      <div className="dialog-actions">
        <button className="button primary" onClick={() => download(packProject(railway), 'application/json', 'winter-railway.project.json')}>
          <FileDown size={17} aria-hidden="true" /> Download project JSON
        </button>
        <button className="button" onClick={() => input.current?.click()}><Upload size={17} aria-hidden="true" /> Open JSON</button>
        <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Open project JSON"
          onChange={async event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (!file) return
            try {
              if (file.size > 200_000) throw new Error('Choose a project JSON file under 200 KB.')
              load(unpackProject(await file.text()))
              close()
            } catch (problem) {
              setError(problem instanceof SyntaxError ? 'The file could not be read as JSON.' :
                problem instanceof Error ? problem.message : 'The project could not be opened.')
            }
          }} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  </Dialog>
}

export function ExportDialog({ railway, close }: Props) {
  const [path, setPath] = useState(scriptPath)
  const [id, setId] = useState(targetId)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const code = useRef<HTMLTextAreaElement>(null)
  let snippet = ''
  let issue = ''
  try { snippet = embedSnippet(path, id) } catch (problem) { issue = (problem as Error).message }

  return <Dialog title="Export website widget" close={close}>
    <div className="dialog-body">
      <p>Download your ride, upload the JavaScript file to your site, and paste the embed code where the train should appear.</p>
      <div className="pair">
        <label className="field">Script path or URL
          <input value={path} onChange={event => { setPath(event.currentTarget.value); setStatus('') }} />
        </label>
        <label className="field">Element ID
          <input value={id} onChange={event => { setId(event.currentTarget.value); setStatus('') }} />
        </label>
      </div>
      <label className="field">Embed code
        <textarea readOnly ref={code} rows={4} className="code" value={snippet} />
      </label>
      <div className="dialog-actions">
        <button className="button primary" disabled={busy} onClick={async () => {
          setBusy(true)
          setError('')
          try { download(await makeScript(railway), 'text/javascript', scriptFile) }
          catch (problem) { setError((problem as Error).message) }
          finally { setBusy(false) }
        }}><FileDown size={17} aria-hidden="true" /> {busy ? 'Preparing…' : 'Download JS'}</button>
        <button className="button" disabled={!snippet} onClick={async () => {
          try {
            await navigator.clipboard.writeText(snippet)
            setStatus('Embed code copied.')
          } catch {
            code.current?.focus()
            code.current?.select()
            setStatus('Embed code selected for copying.')
          }
        }}><Copy size={17} aria-hidden="true" /> Copy embed code</button>
      </div>
      {(issue || error) && <p className="error" role="alert">{issue || error}</p>}
      {status && <p className="muted" role="status">{status}</p>}
    </div>
  </Dialog>
}

export function TestDialog({ railway, close }: Props) {
  const [page, setPage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void makeScript(railway).then(script => {
      if (active) setPage(testPage(script))
    }).catch(problem => {
      if (active) setError(problem.message)
    })
    return () => { active = false }
  }, [railway])

  return <Dialog title="Test on a plain HTML page" close={close} wide>
    <div className="dialog-body">
      <div className="test-toolbar">
        <p>Run the train, try the host controls, or download this page to test offline.</p>
        <button className="button" disabled={!page}
          onClick={() => download(page, 'text/html', 'railway-test.html')}>
          <FileDown size={17} aria-hidden="true" /> Download test HTML
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!error && !page && <p role="status">Preparing the test page…</p>}
      {page && <iframe className="test-frame" title="Standalone railway test" srcDoc={page} sandbox="allow-scripts allow-downloads" />}
    </div>
  </Dialog>
}
