import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DirectionalLight, Group, HemisphereLight,
  InstancedMesh, Line, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera,
  PCFShadowMap, Plane, Raycaster, Scene, SRGBColorSpace, TubeGeometry, Vector2, Vector3, WebGLRenderer,
  type Material, type Matrix4,
} from 'three'
import { asPort, center, railPoints, side, tileLines, type Livery, type Pair, type Railway } from '../rail/model'
import { positionAt, vehiclePose, type Route } from '../rail/route'
import type { RideFrame } from '../rail/ride'
import { makeParts } from './miniatures'
import { idleFrame, type RailView } from './types'

function strip(points: ReturnType<typeof railPoints>, span: number) {
  const vertices: number[] = []
  for (let i = 0; i < points.length; i++) {
    const point = points[i]
    const previous = points[Math.max(0, i - 1)]
    const next = points[Math.min(points.length - 1, i + 1)]
    const magnitude = Math.hypot(next.x - previous.x, next.z - previous.z)
    const x = (next.z - previous.z) / magnitude * span
    const z = (previous.x - next.x) / magnitude * span
    vertices.push(point.x + x, .011, point.z + z, point.x - x, .011, point.z - z)
  }
  const faces: number[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const j = i * 2
    faces.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

function rails(pair: Pair) {
  const points = railPoints(...pair, 12)
  const pipes = [-.087, .087].map(offset => {
    const vertices = points.map((point, index) => {
      const previous = points[Math.max(0, index - 1)]
      const next = points[Math.min(points.length - 1, index + 1)]
      const dx = next.x - previous.x
      const dz = next.z - previous.z
      const length = Math.hypot(dx, dz)
      return new Vector3(point.x + dz / length * offset, .061, point.z - dx / length * offset)
    })
    return new TubeGeometry(new CatmullRomCurve3(vertices), 16, .014, 5)
  })
  return { points, pipes, ballast: strip(points, .164) }
}

type Bucket = { geometry: BufferGeometry; material: Material; poses: Matrix4[]; shadows: boolean }

function batch(group: Group) {
  group.updateMatrixWorld(true)
  const rows = new Map<string, Bucket>()
  group.traverse(object => {
    if (!(object instanceof Mesh) || Array.isArray(object.material)) return
    const { geometry, material, castShadow } = object
    const key = geometry.id + '/' + material.id + '/' + castShadow
    const entry: Bucket = rows.get(key) ?? { geometry, material, poses: [], shadows: castShadow }
    entry.poses.push(object.matrixWorld.clone())
    rows.set(key, entry)
  })
  return Array.from(rows.values(), ({ geometry, material, poses, shadows }) => {
    const instances = new InstancedMesh(geometry, material, poses.length)
    poses.forEach((pose, index) => instances.setMatrixAt(index, pose))
    instances.castShadow = shadows
    instances.receiveShadow = true
    return instances
  })
}

function rectangleLines(size: number) {
  const h = size / 2
  const points = [
    new Vector3(-h, 0, -h), new Vector3(h, 0, -h), new Vector3(h, 0, h),
    new Vector3(-h, 0, h), new Vector3(-h, 0, -h),
  ]
  return new BufferGeometry().setFromPoints(points)
}

export function createMiniature(canvas: HTMLCanvasElement, context: WebGL2RenderingContext): RailView {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.16
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 55)
  scene.add(new HemisphereLight('#e9f9ff', '#687363', 2.45))
  const sun = new DirectionalLight('#fff0d6', 3.15)
  sun.position.set(-5.4, 9.5, 6.3)
  sun.castShadow = true
  sun.shadow.camera.left = sun.shadow.camera.bottom = -6
  sun.shadow.camera.right = sun.shadow.camera.top = 6
  sun.shadow.camera.near = .5
  sun.shadow.camera.far = 25
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -.0005
  sun.shadow.normalBias = .025
  scene.add(sun)
  const fill = new DirectionalLight('#c3e3ed', 1)
  fill.position.set(6, 4, -7)
  scene.add(fill)
  const kit = makeParts()
  const platform = new Group()
  scene.add(platform)
  kit.piece(platform, '#354b46', 0, -.393, 0, 7.59, .54, 7.59, true)
  kit.piece(platform, '#c2a371', 0, -.217, 0, 7.5, .074, 7.5, true)
  kit.piece(platform, '#59746b', 0, -.167, 0, 7.46, .06, 7.46, true)
  kit.mesh(platform, kit.rounded, kit.softSnow, 0, -.083, 0, 7.35, .168, 7.35, false)
  const baseShadow = new MeshBasicMaterial({ color: '#426f68', transparent: true, opacity: .14, depthWrite: false })
  kit.mesh(platform, kit.disc, baseShadow,
    .14, -.67, .26, 4.77, 4.34, 1, false).rotation.x = -Math.PI / 2
  const ballast = kit.material('#a8b3ad')
  const sleeper = kit.material('#695f54')
  const silver = kit.material('#828c8d', 0, .66)
  const paths = new Map<string, ReturnType<typeof rails>>()
  const selectionMat = new LineBasicMaterial({ color: '#bd6b40', depthTest: false, transparent: true, opacity: .93, toneMapped: false })
  const selection = new Line(rectangleLines(.97), selectionMat)
  selection.renderOrder = 8
  selection.visible = false
  scene.add(selection)
  const guideMat = new LineBasicMaterial({ color: '#4c7775', transparent: true, opacity: .25 })
  const marks: Vector3[] = []
  for (let run = 0; run <= side; run++) {
    const shift = run - side / 2
    marks.push(new Vector3(shift, .004, -side / 2), new Vector3(shift, .004, side / 2))
    marks.push(new Vector3(-side / 2, .004, shift), new Vector3(side / 2, .004, shift))
  }
  const grid = new LineSegments(new BufferGeometry().setFromPoints(marks), guideMat)
  grid.visible = false
  scene.add(grid)
  const routeMat = new LineBasicMaterial({ color: '#d09750', transparent: true, opacity: .88, toneMapped: false })
  const routeLine = new Line(new BufferGeometry(), routeMat)
  routeLine.visible = false
  scene.add(routeLine)
  const cloudMat = new MeshStandardMaterial({ color: new Color('#e5f4f4'), transparent: true, opacity: .30, depthWrite: false, roughness: 1 })
  const steam = Array.from({ length: 5 }, () => {
    const puff = new Mesh(kit.sphere, cloudMat)
    scene.add(puff)
    puff.visible = false
    return puff
  })
  const plane = new Plane(new Vector3(0, 1, 0), -.007)
  const ray = new Raycaster()
  const point = new Vector3()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let stock: Group[] = []
  let tiles: InstancedMesh[] = []
  let livery: Livery | undefined
  let active: Route | undefined
  let layoutKey = ''
  let yaw = .60
  let zoom = 1
  let width = 0
  let height = 0
  let frame = idleFrame

  function render() {
    if (!width || !height) return
    const angle = 13
    camera.position.set(Math.sin(yaw) * angle, 10.1, Math.cos(yaw) * angle)
    camera.lookAt(0, -.1, 0)
    const aspect = width / height
    const view = Math.max(8.15, 11.46 / aspect) / zoom / 2
    camera.left = -view * aspect
    camera.right = view * aspect
    camera.top = view
    camera.bottom = -view
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect()
    if (bounds.width === width && bounds.height === height) return
    width = bounds.width
    height = bounds.height
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65, 1600 / width))
    renderer.setSize(width, height, false)
    render()
  }

  function tileScene(railway: Railway) {
    const miniatures = new Group()
    for (const [index, tile] of railway.tiles.entries()) {
      const tileRoot = new Group()
      const at = center(index)
      tileRoot.position.set(at.x, 0, at.z)
      tileRoot.rotation.y = -tile.turn * Math.PI / 2
      miniatures.add(tileRoot)
      const random = (index * 37 % 97) / 97
      if (tile.kind === 'fir') kit.grove(tileRoot, random)
      if (tile.kind === 'cottage' || tile.kind === 'station') kit.chalet(tileRoot, tile.kind === 'station', index)
      if (tile.kind === 'empty' && index % 4 === 1) kit.drift(tileRoot, -.13 + random * .3, -.10, .25 + random * .19)
      for (const [line, pair] of tileLines({ ...tile, turn: asPort(0) }).entries()) {
        const key = pair.join('/')
        if (!paths.has(key)) paths.set(key, rails(pair))
        const track = paths.get(key)!
        kit.mesh(tileRoot, track.ballast, ballast, 0, line * .001, 0, 1, 1, 1, false)
        for (const tube of track.pipes) kit.mesh(tileRoot, tube, silver, 0, line * .001, 0, 1, 1, 1, false)
        for (let tie = line ? 5 : 1; tie < 12; tie += 2) {
          const point = track.points[tie]
          const last = track.points[tie - 1]
          const next = track.points[tie + 1]
          const crossbar = kit.mesh(tileRoot, kit.box, sleeper, point.x, .026, point.z, .276, .023, .045, false)
          crossbar.rotation.y = Math.atan2(next.x - last.x, next.z - last.z)
        }
      }
    }
    for (const meshes of tiles) { scene.remove(meshes); meshes.dispose() }
    tiles = batch(miniatures)
    scene.add(...tiles)
  }

  function draw(value: RideFrame) {
    frame = value
    for (const [index, car] of stock.entries()) {
      const pose = active && vehiclePose(active, value.distance, index)
      car.visible = !!pose
      if (!pose) continue
      car.position.set(pose.x, 0, pose.z)
      car.rotation.y = pose.heading
    }
    for (const [index, puff] of steam.entries()) {
      puff.visible = !!active && value.phase === 'travel' && !reducedMotion.matches
      if (!puff.visible || !active) continue
      const age = (value.seconds * 1.3 + index / steam.length) % 1
      const pose = positionAt(active, value.distance - age * .28 + .13)
      puff.position.set(pose.x - age * .11, .38 + age * .31, pose.z)
      puff.scale.setScalar(.038 + age * .055)
    }
    render()
  }

  function update(railway: Railway, route?: Route) {
    active = route
    const key = railway.tiles.map(tile => tile.kind + tile.turn).join('/')
    if (key !== layoutKey) {
      tileScene(railway)
      layoutKey = key
      renderer.shadowMap.needsUpdate = true
    }
    if (livery !== railway.livery) {
      scene.remove(...stock)
      stock = [kit.vehicle(railway.livery, false), kit.vehicle(railway.livery, true), kit.vehicle(railway.livery, true)]
      stock.forEach(car => car.traverse(object => { object.castShadow = false }))
      scene.add(...stock)
      livery = railway.livery
    }
    routeLine.geometry.dispose()
    routeLine.geometry = new BufferGeometry().setFromPoints(
      route?.samples.filter(point => point.distance >= 0).map(point => new Vector3(point.x, .086, point.z)) ?? [],
    )
    draw(frame)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  return {
    mode: 'webgl',
    update,
    draw,
    guide(index, trace) {
      grid.visible = index !== undefined
      selection.visible = index !== undefined
      if (index !== undefined) {
        const at = center(index)
        selection.position.set(at.x, .077, at.z)
      }
      routeLine.visible = trace && !!active
      render()
    },
    orbit(amount) { yaw += amount; render() },
    zoom(amount) { zoom = Math.min(1.7, Math.max(.73, zoom + amount)); render() },
    resetCamera() { yaw = .60; zoom = 1; render() },
    hit(x, y) {
      const bounds = canvas.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return undefined
      ray.setFromCamera(new Vector2((x - bounds.left) / bounds.width * 2 - 1, 1 - (y - bounds.top) / bounds.height * 2), camera)
      if (!ray.ray.intersectPlane(plane, point)) return undefined
      const col = Math.floor(point.x + side / 2)
      const row = Math.floor(point.z + side / 2)
      return col < 0 || col >= side || row < 0 || row >= side ? undefined : row * side + col
    },
    destroy() {
      observer.disconnect()
      for (const block of tiles) block.dispose()
      for (const path of paths.values()) { path.ballast.dispose(); path.pipes.forEach(pipe => pipe.dispose()) }
      selection.geometry.dispose()
      grid.geometry.dispose()
      routeLine.geometry.dispose()
      selectionMat.dispose()
      guideMat.dispose()
      routeMat.dispose()
      cloudMat.dispose()
      baseShadow.dispose()
      kit.destroy()
      sun.shadow.map?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
