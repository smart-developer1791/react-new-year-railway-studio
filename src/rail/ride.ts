import type { Route, Stop } from './route.ts'

export type Call = Stop & { arrive: number; leave: number }
export type Service = { route: Route; calls: Call[]; duration: number }
export type RideFrame = { seconds: number; distance: number; call: number; phase: 'ready' | 'travel' | 'station' | 'done'; lap: number }

export function schedule(route: Route, speed: number): Service {
  const calls: Call[] = [{ ...route.stops[0], arrive: 0, leave: 0 }]
  for (const [index, stop] of route.stops.slice(1).entries()) {
    const previous = calls.at(-1)!
    const arrive = previous.leave + (stop.distance - previous.distance) / speed + .38
    const destination = index + 2 === route.stops.length && !route.loop
    calls.push({ ...stop, arrive, leave: arrive + (destination ? 0 : 1.55) })
  }
  return { route, calls, duration: calls.at(-1)!.leave }
}

function acceleration(t: number) {
  const ramp = .16
  const reach = 1 - ramp
  if (t <= ramp) return t * t / (2 * ramp * reach)
  if (t >= 1 - ramp) return 1 - (1 - t) ** 2 / (2 * ramp * reach)
  return (t - ramp / 2) / reach
}

export function frameAt(service: Service, elapsed: number): RideFrame {
  const lap = service.route.loop ? Math.floor(elapsed / service.duration) : 0
  const seconds = service.route.loop ? (elapsed % service.duration) : Math.min(service.duration, elapsed)
  const last = service.calls.length - 1
  if (!elapsed) return { seconds, distance: 0, call: 0, phase: 'ready', lap }
  for (let index = 1; index <= last; index++) {
    const call = service.calls[index]
    const previous = service.calls[index - 1]
    if (seconds < call.arrive) {
      const progress = (seconds - previous.leave) / (call.arrive - previous.leave)
      return { seconds, distance: previous.distance + (call.distance - previous.distance) * acceleration(progress), call: index, phase: 'travel', lap }
    }
    if (seconds < call.leave || index === last) {
      return { seconds, distance: call.distance, call: index, phase: index === last && !service.route.loop ? 'done' : 'station', lap }
    }
  }
  return { seconds, distance: service.route.length, call: last, phase: 'done', lap }
}

export function passedCalls(service: Service, from: number, to: number) {
  const arrivals: { call: Call; lap: number }[] = []
  const finalLap = service.route.loop ? Math.floor(to / service.duration) : 0
  const firstLap = service.route.loop ? Math.floor(from / service.duration) : 0
  for (let lap = Math.max(firstLap, finalLap - 1); lap <= finalLap; lap++) {
    for (const call of service.calls.slice(1)) {
      const time = lap * service.duration + call.arrive
      if (time > from && time <= to) arrivals.push({ call, lap })
    }
  }
  return arrivals
}

export function createRide(service: Service, display: (value: RideFrame) => void, playback: (playing: boolean) => void,
  arrival?: (call: Call, lap: number) => void) {
  let seconds = 0
  let base = 0
  let started = 0
  let handle = 0
  let active = false

  function show(time: number) {
    seconds = time
    display(frameAt(service, seconds))
  }

  function pause() {
    if (handle) cancelAnimationFrame(handle)
    handle = 0
    if (active) { active = false; playback(false) }
  }

  function tick(now: number) {
    if (!active) return
    const next = base + (now - started) / 1000
    const calls = passedCalls(service, seconds, next)
    show(service.route.loop ? next : Math.min(next, service.duration))
    for (const { call, lap } of calls) arrival?.(call, lap)
    if (!service.route.loop && next >= service.duration) pause()
    if (active) handle = requestAnimationFrame(tick)
  }

  return {
    get playing() { return active },
    play() {
      if (active) return
      if (!service.route.loop && seconds >= service.duration) show(0)
      base = seconds
      started = performance.now()
      active = true
      playback(true)
      handle = requestAnimationFrame(tick)
    },
    pause,
    seek(time: number) {
      pause()
      show(Math.min(service.duration, Math.max(0, time)))
    },
    destroy: pause,
  }
}

export type Ride = ReturnType<typeof createRide>
