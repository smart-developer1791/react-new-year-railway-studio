import type { Railway } from '../rail/model'
import type { RideFrame } from '../rail/ride'
import type { Route } from '../rail/route'

export type RailView = {
  mode: 'webgl' | 'plan'
  update(railway: Railway, route?: Route): void
  guide(index: number | undefined, trace: boolean): void
  draw(frame: RideFrame): void
  orbit(turn: number): void
  zoom(amount: number): void
  resetCamera(): void
  hit(x: number, y: number): number | undefined
  destroy(): void
}

export const idleFrame: RideFrame = { seconds: 0, distance: 0, call: 0, phase: 'ready', lap: 0 }
