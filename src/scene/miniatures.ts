import {
  BoxGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial,
  SRGBColorSpace, SphereGeometry, type BufferGeometry, type Material, type Object3D,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Livery } from '../rail/model'
import { liveries } from '../rail/model'

export function makeParts() {
  const box = new BoxGeometry()
  const rounded = new RoundedBoxGeometry(1, 1, 1, 2, .085)
  const cylinder = new CylinderGeometry(1, 1, 1, 11)
  const taper = new CylinderGeometry(.72, 1, 1, 11)
  const cone = new CylinderGeometry(.035, 1, 1, 9)
  const sphere = new SphereGeometry(1, 10, 7)
  const disc = new CircleGeometry(1, 48)
  const geometries = [box, rounded, cylinder, taper, cone, sphere, disc]
  const materials = new Map<string, MeshStandardMaterial>()
  const snowCanvas = document.createElement('canvas')
  snowCanvas.width = snowCanvas.height = 256
  const pen = snowCanvas.getContext('2d')!
  pen.fillStyle = '#fcffff'
  pen.fillRect(0, 0, 256, 256)
  let seed = 267
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
  for (let i = 0; i < 9800; i++) {
    pen.fillStyle = i % 4 ? '#bacfd22c' : '#9ebac63d'
    pen.fillRect(random() * 256, random() * 256, .6 + random() * 1.7, .45 + random())
  }
  const snowTexture = new CanvasTexture(snowCanvas)
  snowTexture.colorSpace = SRGBColorSpace

  function material(color: string, light = 0, metal = 0, texture = false) {
    const key = color + '/' + light + '/' + metal + '/' + texture
    if (!materials.has(key)) materials.set(key, new MeshStandardMaterial({
      color, roughness: metal ? .37 : .81, metalness: metal, emissive: light ? color : '#000000',
      emissiveIntensity: light, map: texture ? snowTexture : null,
    }))
    return materials.get(key)!
  }

  function mesh(parent: Object3D, geometry: BufferGeometry, mat: Material, x: number, y: number, z: number,
    width: number, height: number, depth: number, cast = true) {
    const object = new Mesh(geometry, mat)
    object.position.set(x, y, z)
    object.scale.set(width, height, depth)
    object.castShadow = cast
    object.receiveShadow = true
    parent.add(object)
    return object
  }

  const piece = (parent: Object3D, color: string, x: number, y: number, z: number, width: number, height: number, depth: number,
    soft = false, cast = true) => mesh(parent, soft ? rounded : box, material(color), x, y, z, width, height, depth, cast)
  const softSnow = material('#eaf3f1', 0, 0, true)
  const glowing = material('#fbc36f', .78)
  const glassGold = material('#f9ca85', .55)

  function drift(parent: Object3D, x: number, z: number, spread: number) {
    mesh(parent, sphere, softSnow, x, .005, z, spread, .06, spread * .68, false)
  }

  function tree(parent: Group, x: number, z: number, size: number) {
    const trunk = material('#665348')
    const pines = [material('#38594d'), material('#476958'), material('#557664')]
    mesh(parent, cylinder, trunk, x, size * .12, z, size * .058, size * .24, size * .058)
    for (let rank = 0; rank < 3; rank++) {
      const spread = size * (.35 - rank * .065)
      const y = size * (.39 + rank * .19)
      const height = size * (.45 - rank * .045)
      mesh(parent, cone, pines[rank], x, y, z, spread, height, spread)
      mesh(parent, cone, softSnow, x, y + height * .14, z, spread * .86, height * .83, spread * .88)
    }
    drift(parent, x, z, size * .33)
  }

  function grove(parent: Group, variation: number) {
    tree(parent, -.19, -.04, .75 + variation * .23)
    tree(parent, .18, .16, .64 + variation * .14)
    tree(parent, .19, -.24, .45 + variation * .18)
  }

  function chalet(parent: Group, station: boolean, shade: number) {
    const group = new Group()
    parent.add(group)
    if (station) { group.position.x = -.303; group.scale.set(.65, .71, .76) }
    const trim = shade % 2 ? '#f0d7b4' : '#e1c0a3'
    const walls = station ? '#6d4e3e' : shade % 2 ? '#a85649' : '#c08e61'
    const roof = station ? '#3d6966' : '#4e606e'
    piece(group, '#7b8d86', 0, .032, 0, .61, .064, .75, true)
    piece(group, walls, 0, .233, 0, .48, .41, .61, true)
    piece(group, trim, 0, .431, 0, .505, .044, .628, true)
    piece(group, '#664440', 0, .337, 0, .37, .255, .52, true)
    for (const sign of [-1, 1]) {
      const panel = piece(group, roof, sign * .143, .503, 0, .347, .051, .734, true)
      panel.rotation.z = sign * -.475
      const cap = mesh(group, rounded, softSnow, sign * .146, .531, 0, .347, .041, .738)
      cap.rotation.z = panel.rotation.z
    }
    piece(group, '#675450', .116, .589, -.153, .090, .176, .104, true)
    mesh(group, rounded, softSnow, .116, .683, -.153, .105, .030, .116)
    piece(group, '#714d3c', .051, .159, .31, .123, .217, .018, true)
    mesh(group, box, glassGold, -.122, .237, .314, .108, .117, .015)
    piece(group, trim, -.122, .237, .326, .013, .127, .011)
    piece(group, trim, -.122, .237, .327, .116, .013, .012)
    for (const z of [-.169, .139]) {
      mesh(group, box, glassGold, .245, .238, z, .015, .104, .113)
      piece(group, trim, .255, .239, z, .012, .112, .012)
      piece(group, trim, .255, .239, z, .015, .011, .122)
    }
    for (let i = 0; i < 6; i++) mesh(group, sphere, glowing, -.215 + i * .086, .401, .322, .015, .015, .015, false)
    if (station) {
      piece(parent, '#97866f', .278, .024, 0, .185, .046, .73, true)
      for (const z of [-.283, .283]) {
        mesh(parent, cylinder, material('#47665d'), .313, .154, z, .015, .266, .015)
        mesh(parent, sphere, glowing, .313, .293, z, .038, .046, .038, false)
        piece(parent, '#657d74', .313, .337, z, .087, .020, .083, true)
      }
    } else {
      piece(group, '#9a9384', 0, .026, .375, .29, .052, .155, true)
      drift(group, -.37, .24, .15)
    }
  }

  function vehicle(livery: Livery, coach: boolean) {
    const group = new Group()
    const style = liveries[livery]
    const tone = coach ? style.carriage : style.engine
    const frame = '#393d40'
    const brass = material(style.trim, .09, .32)
    const boiler = material(tone, .04, .11)
    const wheel = material('#33383d', 0, .26)
    const length = coach ? .55 : .61
    piece(group, frame, 0, .118, 0, .256, .07, length, true)
    for (const x of [-.127, .127]) {
      for (const z of [-.179, .169]) {
        const tire = mesh(group, cylinder, wheel, x, .087, z, .052, .034, .052)
        tire.rotation.z = Math.PI / 2
        const hub = mesh(group, cylinder, brass, x * 1.12, .087, z, .024, .012, .024)
        hub.rotation.z = Math.PI / 2
      }
    }
    if (coach) {
      piece(group, tone, 0, .234, 0, .230, .174, .465, true)
      piece(group, '#3c4850', 0, .331, 0, .264, .048, .507, true)
      for (const x of [-.118, .118]) for (const z of [-.140, 0, .14]) {
        mesh(group, box, glowing, x, .254, z, .009, .063, .082, false)
      }
    } else {
      const barrel = mesh(group, cylinder, boiler, 0, .223, .076, .092, .324, .092)
      barrel.rotation.x = Math.PI / 2
      for (const z of [-.043, .115, .221]) {
        const binding = mesh(group, cylinder, brass, 0, .223, z, .096, .022, .096)
        binding.rotation.x = Math.PI / 2
      }
      piece(group, tone, 0, .251, -.159, .218, .189, .189, true)
      piece(group, '#394a50', 0, .357, -.159, .250, .049, .219, true)
      for (const x of [-.112, .112]) {
        mesh(group, box, glowing, x, .273, -.137, .009, .070, .075, false)
      }
      mesh(group, taper, material(frame), 0, .343, .146, .039, .089, .039)
      mesh(group, cylinder, brass, 0, .392, .146, .047, .020, .047)
      mesh(group, sphere, glowing, 0, .272, .253, .040, .036, .021, false)
      piece(group, '#ca6251', 0, .106, .321, .270, .050, .029, true)
    }
    return group
  }

  return {
    box, rounded, disc, sphere, softSnow, mesh, piece, material, grove, chalet, vehicle, drift,
    destroy() {
      geometries.forEach(geometry => geometry.dispose())
      materials.forEach(material => material.dispose())
      snowTexture.dispose()
    },
  }
}
