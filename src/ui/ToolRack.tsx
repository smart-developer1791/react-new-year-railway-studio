import { useEffect, useRef } from 'react'
import { Eraser, House, MapPin, MousePointer2, RotateCw, TreePine } from 'lucide-react'
import { compass, kinds, railPoints, tileLines, type Kind, type Port } from '../rail/model'

export type Tool = 'inspect' | Kind

function TrackGlyph({ kind, turn }: { kind: Kind; turn: Port }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const pen = canvas.current?.getContext('2d')
    if (!pen) return
    pen.setTransform(32, 0, 0, 32, 24, 24)
    pen.clearRect(-.75, -.75, 1.5, 1.5)
    for (const pair of tileLines({ kind, turn })) {
      pen.beginPath()
      railPoints(...pair, 12).forEach(({ x, z }, i) => { if (!i) pen.moveTo(x, z); else pen.lineTo(x, z) })
      pen.strokeStyle = '#527568'
      pen.lineWidth = .21
      pen.stroke()
      pen.strokeStyle = '#e2efe4'
      pen.lineWidth = .104
      pen.stroke()
    }
  }, [kind, turn])
  return <canvas aria-hidden="true" width="48" height="48" ref={canvas} />
}

const tools: Tool[] = ['inspect', 'straight', 'curve', 'switch', 'crossing', 'station', 'fir', 'cottage', 'empty']

export function ToolRack({ tool, turn, choose, rotate }: { tool: Tool; turn: Port; choose: (tool: Tool) => void; rotate: () => void }) {
  return <section className="rack" aria-label="Track pieces">
    <h3>Track bench</h3>
    <div className="pieces" role="group" aria-label="Placement tools">
      {tools.map(value => <button key={value} type="button" className="piece" aria-pressed={tool === value} onClick={() => choose(value)}>
        {value === 'inspect' ? <MousePointer2 size={19} aria-hidden="true" /> :
          value === 'empty' ? <Eraser size={19} aria-hidden="true" /> :
            value === 'fir' ? <TreePine size={20} aria-hidden="true" /> :
              value === 'cottage' ? <House size={19} aria-hidden="true" /> :
                value === 'station' ? <MapPin size={19} aria-hidden="true" /> :
                  <TrackGlyph kind={value} turn={value === tool ? turn : 0} />}
        <span>{value === 'inspect' ? 'Inspect' : kinds[value]}</span>
      </button>)}
    </div>
    <button className="button rotate-tool" type="button" onClick={rotate} aria-label="Rotate piece before placement">
      <RotateCw size={17} aria-hidden="true" /> {compass[turn]}
    </button>
  </section>
}
