/**
 * Alder Park in 2050: what is added to the town, without changing its layout.
 *
 * - the M1 maglev on a slender guideway above Mill Road, with a station;
 * - driverless pods following the traffic;
 * - two air taxis on a high corridor;
 * - public information totems and a holographic town board, showing live
 *   data from the simulation (the clock, the next train, the town's empathy,
 *   the last thing that happened);
 * - a skyline of towers beyond the hills;
 * - ground lighting that comes on around people in the evening.
 *
 * Calm, bright and green rather than neon: white composite, dark glass, thin
 * lines of light. Static parts are merged per material, like the town itself.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as tex from './textures.ts'

/** Things added at street level that people must walk around: [x, z, radius]. */
export const BLOCKERS: [number, number, number][] = []

const TRACK_Z = -22
const TRACK_Y = 9.6
const STATION_X = 29
const PYLONS = [-117, -91, -65, -39, -13, 13, 39, 65, 91, 117]
const TOTEMS: [number, number, number][] = [[-9.6, 61.5, 0], [4.9, -15.2, Math.PI / 2], [9.2, 1.2, Math.PI / 2], [-21, 71, 0.6], [7.2, 66.5, -0.5]]

export interface FutureInfo { meter: number; headline: string }
export interface Future {
  group: THREE.Group
  update: (t: number, dt: number, dusk: number, focus: THREE.Vector3, info: FutureInfo) => void
  /** Seconds until the maglev next stops at the station (0 while it stands there). */
  eta: () => number
}

/** One leg of the maglev's run: out to one end, a stop at the station on the way. */
const RUN = 22
const DWELL = 8
const END = 150
const LEG = RUN * 2 + DWELL + 4
const ease = (k: number) => k * k * (3 - 2 * k)
function trainAt(t: number): { x: number; dir: number; eta: number } {
  const c = t % (LEG * 2)
  const back = c >= LEG
  const u = back ? c - LEG : c
  const from = back ? END : -END
  const to = -from
  let x: number
  let eta: number
  if (u < RUN) { x = from + (STATION_X - from) * ease(u / RUN); eta = RUN - u } else if (u < RUN + DWELL) { x = STATION_X; eta = 0 } else if (u < RUN * 2 + DWELL) { x = STATION_X + (to - STATION_X) * ease((u - RUN - DWELL) / RUN); eta = LEG - u + RUN } else { x = to; eta = LEG - u + RUN }
  return { x, dir: back ? -1 : 1, eta }
}

export function buildFuture(): Future {
  const group = new THREE.Group()
  const white = new THREE.MeshStandardMaterial({ color: '#eef1f2', roughness: 0.36, metalness: 0.08 })
  const glass = new THREE.MeshStandardMaterial({ color: '#16222b', roughness: 0.06, metalness: 0.7 })
  const clear = new THREE.MeshStandardMaterial({ color: '#cfe9f2', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false })
  const line = new THREE.MeshBasicMaterial({ color: '#9aeaff' })
  const warm = new THREE.MeshBasicMaterial({ color: '#ffe9c2' })

  const bins = new Map<THREE.Material, THREE.BufferGeometry[]>()
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(1, 1, 1)))
    if (!bins.has(mat)) bins.set(mat, [])
    bins.get(mat)!.push(g)
  }
  const boxG = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)

  /* ------------------------------------------------------------ maglev */
  put(boxG(300, 0.42, 1.5), white, 0, TRACK_Y, TRACK_Z)
  put(boxG(300, 0.16, 0.5), glass, 0, TRACK_Y + 0.29, TRACK_Z)
  put(boxG(300, 0.05, 0.08), line, 0, TRACK_Y - 0.24, TRACK_Z - 0.6)
  put(boxG(300, 0.05, 0.08), line, 0, TRACK_Y - 0.24, TRACK_Z + 0.6)
  for (const x of PYLONS) {
    put(new THREE.CylinderGeometry(0.26, 0.42, TRACK_Y - 0.6, 20), white, x, (TRACK_Y - 0.6) / 2, TRACK_Z)
    put(new THREE.CylinderGeometry(0.75, 0.26, 0.5, 20), white, x, TRACK_Y - 0.45, TRACK_Z)
    put(new THREE.CylinderGeometry(0.47, 0.47, 0.08, 20), line, x, 0.9, TRACK_Z)
    BLOCKERS.push([x, TRACK_Z, 0.5])
  }
  // the station: a platform beside the guideway, a glass roof, and a lift down to the pavement
  const pz = TRACK_Z - 2.5
  put(boxG(26, 0.28, 3), white, STATION_X, TRACK_Y - 0.1, pz)
  put(boxG(26, 0.05, 0.1), line, STATION_X, TRACK_Y + 0.07, pz + 1.42)
  put(boxG(27, 0.1, 4.2), clear, STATION_X, TRACK_Y + 3.3, pz - 0.2)
  put(boxG(27, 0.12, 0.14), white, STATION_X, TRACK_Y + 3.3, pz + 1.9)
  put(boxG(27, 0.12, 0.14), white, STATION_X, TRACK_Y + 3.3, pz - 2.3)
  put(boxG(26, 1.05, 0.05), clear, STATION_X, TRACK_Y + 0.56, pz - 1.46)
  for (const dx of [-12, -4, 4, 12]) put(new THREE.CylinderGeometry(0.06, 0.06, 3.3, 10), white, STATION_X + dx, TRACK_Y + 1.65, pz - 1.4)
  for (const dx of [-11, 11]) put(new THREE.CylinderGeometry(0.2, 0.3, TRACK_Y - 0.2, 16), white, STATION_X + dx, (TRACK_Y - 0.2) / 2, pz - 0.6)
  const liftZ = pz - 2.7
  put(new THREE.CylinderGeometry(1.15, 1.15, TRACK_Y + 3.2, 28, 1, true), clear, STATION_X, (TRACK_Y + 3.2) / 2, liftZ)
  put(new THREE.CylinderGeometry(1.22, 1.22, 0.16, 28), white, STATION_X, 0.08, liftZ)
  put(new THREE.CylinderGeometry(1.22, 1.22, 0.16, 28), white, STATION_X, TRACK_Y + 3.2, liftZ)
  put(new THREE.TorusGeometry(1.17, 0.03, 6, 40).rotateX(Math.PI / 2), line, STATION_X, 2.6, liftZ)
  BLOCKERS.push([STATION_X, liftZ, 1.3], [STATION_X - 11, pz - 0.6, 0.4], [STATION_X + 11, pz - 0.6, 0.4])

  const train = new THREE.Group()
  const trainLit = new THREE.MeshStandardMaterial({ color: '#16222b', roughness: 0.08, metalness: 0.6, emissive: '#ffd9a0', emissiveIntensity: 0 })
  for (let i = -1; i <= 1; i++) {
    const car = new THREE.Mesh(new THREE.CapsuleGeometry(1.2, 6.6, 8, 20).rotateZ(Math.PI / 2), white)
    car.scale.set(1, 0.86, 1)
    car.position.set(i * 9.4, 0, 0)
    const band = new THREE.Mesh(new THREE.CapsuleGeometry(1.215, 5.4, 6, 20, 1).rotateZ(Math.PI / 2), trainLit)
    band.scale.set(1, 0.3, 1)
    band.position.set(i * 9.4, 0.28, 0)
    const stripe = new THREE.Mesh(boxG(7.4, 0.05, 2.44), line)
    stripe.position.set(i * 9.4, -0.52, 0)
    car.castShadow = true
    train.add(car, band, stripe)
  }
  train.position.set(-END, TRACK_Y + 1.42, TRACK_Z)
  group.add(train)

  /* ----------------------------------------------------------- skyline */
  // towers beyond the hills: far enough that the haze softens them
  const r = tex.rng(2050)
  // a glass curtain wall, drawn once: floors, mullions, a few lit rooms for the evening
  const wall = document.createElement('canvas')
  wall.width = 128
  wall.height = 512
  const lit = document.createElement('canvas')
  lit.width = 128
  lit.height = 512
  {
    const g = wall.getContext('2d')!
    const e = lit.getContext('2d')!
    const grad = g.createLinearGradient(0, 0, 0, 512)
    grad.addColorStop(0, '#d7e6ee')
    grad.addColorStop(1, '#9fb7c6')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 512)
    e.fillStyle = '#000'
    e.fillRect(0, 0, 128, 512)
    for (let y = 0; y < 512; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        const k = r()
        g.fillStyle = `rgba(${40 + k * 50}, ${70 + k * 60}, ${95 + k * 60}, 0.55)`
        g.fillRect(x + 1, y + 1.5, 6.4, 5)
        if (r() < 0.3) { e.fillStyle = r() < 0.7 ? '#ffd9a0' : '#cfe9ff'; e.fillRect(x + 1, y + 1.5, 6.4, 5) }
      }
    }
  }
  const wallTex = new THREE.CanvasTexture(wall)
  wallTex.colorSpace = THREE.SRGBColorSpace
  wallTex.wrapS = THREE.RepeatWrapping
  wallTex.repeat.set(4, 1)
  const litTex = new THREE.CanvasTexture(lit)
  litTex.colorSpace = THREE.SRGBColorSpace
  litTex.wrapS = THREE.RepeatWrapping
  litTex.repeat.set(4, 1)
  const towerMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.22, metalness: 0.55, emissive: '#ffffff', emissiveMap: litTex, emissiveIntensity: 0 })
  // the city beyond the hills: glass towers that narrow as they rise, spires, and towers of planted plates
  const profile = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([rr, y]) => new THREE.Vector2(rr, y)), 20)
  const SHAPES = [
    profile([[0.62, 0], [0.7, 0.08], [0.68, 0.45], [0.6, 0.7], [0.44, 0.86], [0.24, 0.95], [0.001, 1]]),
    profile([[0.5, 0], [0.46, 0.3], [0.36, 0.6], [0.2, 0.82], [0.07, 0.9], [0.02, 1]]),
    profile([[0.5, 0], [0.62, 0.2], [0.7, 0.5], [0.62, 0.75], [0.4, 0.92], [0.001, 1]]),
    profile([[0.4, 0], [0.4, 0.1], [0.72, 0.1], [0.72, 0.12], [0.42, 0.12], [0.42, 0.3], [0.7, 0.3], [0.7, 0.32], [0.42, 0.32], [0.42, 0.5], [0.66, 0.5], [0.66, 0.52], [0.4, 0.52], [0.4, 0.7], [0.6, 0.7], [0.6, 0.72], [0.38, 0.72], [0.36, 0.9], [0.5, 0.9], [0.5, 0.92], [0.001, 0.93]]),
  ]
  const N = 84
  const per = Math.ceil(N / SHAPES.length)
  const skyline = SHAPES.map((g) => new THREE.InstancedMesh(g, towerMat, per))
  const counts = SHAPES.map(() => 0)
  const M = new THREE.Matrix4()
  const Q = new THREE.Quaternion()
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + r() * 0.07
    const rad = 500 + r() * 230
    const kind = i % SHAPES.length
    const hgt = (kind === 1 ? 150 : 90) + r() * r() * 230
    const wid = (kind === 1 ? 22 : 30) + r() * 26
    Q.setFromEuler(new THREE.Euler(0, r() * 3, 0))
    skyline[kind].setMatrixAt(counts[kind]++, M.compose(new THREE.Vector3(Math.cos(a) * rad, -10, Math.sin(a) * rad), Q, new THREE.Vector3(wid, hgt, wid)))
  }
  skyline.forEach((m, i) => { m.count = counts[i]; m.frustumCulled = false; group.add(m) })

  /* -------------------------------------------------- driverless pods */
  const pod = () => {
    const g = new THREE.Group()
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.82, 1.5, 6, 16).rotateX(Math.PI / 2), white)
    body.scale.set(1, 0.78, 1)
    body.position.y = 0.86
    body.castShadow = true
    const top = new THREE.Mesh(new THREE.CapsuleGeometry(0.76, 1.1, 6, 16).rotateX(Math.PI / 2), glass)
    top.scale.set(1, 0.62, 1)
    top.position.y = 1.18
    const skirt = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 6, 36).rotateX(Math.PI / 2), line)
    skirt.scale.set(1, 1, 1.75)
    skirt.position.y = 0.34
    const head = new THREE.Mesh(boxG(0.9, 0.06, 0.04), warm)
    head.position.set(0, 0.74, 1.55)
    g.add(body, top, skirt, head)
    return g
  }
  // each pod keeps a fixed gap behind an existing car, so nothing overlaps
  const pods: { o: THREE.Group; axis: 'x' | 'z'; fixed: number; speed: number; at: number; from: number; to: number }[] = [
    { o: pod(), axis: 'x', fixed: -22 + 1.9, speed: 8, at: -90 - 17, from: -125, to: 125 },
    { o: pod(), axis: 'x', fixed: -22 - 1.9, speed: -7, at: 60 + 17, from: -125, to: 125 },
    { o: pod(), axis: 'z', fixed: -46 + 1.4, speed: 6, at: -100 - 15, from: -135, to: 145 },
    { o: pod(), axis: 'x', fixed: 54 - 1.9, speed: -8.5, at: -40 + 18, from: -125, to: 125 },
  ]
  for (const p of pods) group.add(p.o)

  /* -------------------------------------------------------- air taxis */
  const taxi = (i: number) => {
    const g = new THREE.Group()
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, 2.2, 6, 16).rotateX(Math.PI / 2), white)
    hull.scale.set(1, 0.8, 1)
    const cab = new THREE.Mesh(new THREE.SphereGeometry(0.74, 16, 12), glass)
    cab.scale.set(0.95, 0.7, 1.3)
    cab.position.set(0, 0.22, 0.75)
    g.add(hull, cab)
    for (const [x, z] of [[-1.9, 1.3], [1.9, 1.3], [-1.9, -1.3], [1.9, -1.3]]) {
      const boom = new THREE.Mesh(boxG(Math.abs(x), 0.08, 0.14), white)
      boom.position.set(x / 2, 0.1, z)
      const duct = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 8, 28).rotateX(Math.PI / 2), white)
      duct.position.set(x, 0.14, z)
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.66, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#dfe7ea', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }))
      disc.position.set(x, 0.14, z)
      g.add(boom, duct, disc)
    }
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5a4d' }))
    red.position.set(-1.9, 0.3, -1.3)
    const green = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#7dffb0' }))
    green.position.set(1.9, 0.3, -1.3)
    const belly = new THREE.Mesh(boxG(0.9, 0.04, 1.6), line)
    belly.position.y = -0.64
    g.add(red, green, belly)
    g.userData = { a: i * 3.3, sp: i ? -0.035 : 0.045, rx: 150 + i * 40, rz: 190 - i * 30, y: 52 + i * 16 }
    group.add(g)
    return g
  }
  const taxis = [taxi(0), taxi(1)]

  /* ------------------------------------------ public information */
  const screen = document.createElement('canvas')
  screen.width = 256
  screen.height = 512
  const screenTex = new THREE.CanvasTexture(screen)
  screenTex.colorSpace = THREE.SRGBColorSpace
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })
  for (const [x, z, ry] of TOTEMS) {
    put(boxG(0.62, 2.5, 0.12), glass, x, 1.35, z, ry)
    put(boxG(0.7, 0.1, 0.3), white, x, 0.05, z, ry)
    put(boxG(0.62, 0.04, 0.13), line, x, 2.62, z, ry)
    for (const s of [1, -1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 1.04), screenMat)
      m.position.set(x + Math.sin(ry) * 0.065 * s, 1.72, z + Math.cos(ry) * 0.065 * s)
      m.rotation.y = ry + (s < 0 ? Math.PI : 0)
      group.add(m)
    }
    BLOCKERS.push([x, z, 0.35])
  }
  // the town board: a sheet of light on two thin masts at the corner of the square
  const board = document.createElement('canvas')
  board.width = 1024
  board.height = 384
  const boardTex = new THREE.CanvasTexture(board)
  boardTex.colorSpace = THREE.SRGBColorSpace
  const boardMat = new THREE.MeshBasicMaterial({ map: boardTex, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), boardMat)
  const BX = -13, BZ = 101, BR = -2.14
  sheet.position.set(BX, 5.4, BZ)
  sheet.rotation.y = BR
  group.add(sheet)
  for (const dx of [-4.1, 4.1]) {
    const mx = BX + Math.cos(BR) * dx, mz = BZ - Math.sin(BR) * dx
    put(new THREE.CylinderGeometry(0.05, 0.08, 7.2, 10), white, mx, 3.6, mz)
    BLOCKERS.push([mx, mz, 0.3])
  }
  put(boxG(8.3, 0.04, 0.06), line, BX, 6.95, BZ, BR)
  put(boxG(8.3, 0.04, 0.06), line, BX, 3.85, BZ, BR)

  /* --------------------------------------------- responsive lighting */
  const POOLS = 25
  const poolMat = new THREE.MeshBasicMaterial({ map: tex.glow('rgba(255,236,200,0.85)', 'rgba(255,236,200,0)'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), poolMat, POOLS)
  pools.frustumCulled = false
  pools.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(POOLS * 3), 3)
  group.add(pools)

  for (const [mat, geos] of bins) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat)
    m.castShadow = mat === white
    m.receiveShadow = mat === white
    group.add(m)
  }

  let drawn = ''
  let eta = 0
  const wrap = (g: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lh: number, max: number) => {
    const words = text.split(' ')
    let row = ''
    let n = 0
    for (const w of words) {
      if (g.measureText(`${row} ${w}`).width > width && row) {
        g.fillText(row, x, y + n * lh)
        row = w
        if (++n >= max) return
      } else row = row ? `${row} ${w}` : w
    }
    g.fillText(row, x, y + n * lh)
  }
  const draw = (info: FutureInfo) => {
    const now = new Date()
    const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const next = eta < 1 ? 'at the platform' : `in ${Math.ceil(eta)} s`
    const key = `${clock}|${Math.ceil(eta / 2)}|${info.meter}|${info.headline}`
    if (key === drawn) return
    drawn = key
    const hue = 8 + info.meter * 1.1
    {
      const g = screen.getContext('2d')!
      g.fillStyle = '#0d171d'
      g.fillRect(0, 0, 256, 512)
      g.fillStyle = '#9aeaff'
      g.font = '600 17px system-ui, sans-serif'
      g.fillText('ALDER PARK · 2050', 18, 36)
      g.fillStyle = '#ffffff'
      g.font = '700 62px system-ui, sans-serif'
      g.fillText(clock, 16, 104)
      g.fillStyle = 'rgba(255,255,255,0.14)'
      g.fillRect(18, 126, 220, 2)
      g.fillStyle = '#9aeaff'
      g.font = '600 15px system-ui, sans-serif'
      g.fillText('M1 MAGLEV · MILL ROAD', 18, 158)
      g.fillStyle = '#ffffff'
      g.font = '600 26px system-ui, sans-serif'
      g.fillText(next, 18, 190)
      g.fillStyle = 'rgba(255,255,255,0.14)'
      g.fillRect(18, 212, 220, 2)
      g.fillStyle = '#9aeaff'
      g.font = '600 15px system-ui, sans-serif'
      g.fillText('TOWN EMPATHY', 18, 244)
      g.fillStyle = `hsl(${hue}, 80%, 62%)`
      g.font = '700 54px system-ui, sans-serif'
      g.fillText(String(info.meter), 18, 300)
      g.fillStyle = 'rgba(255,255,255,0.14)'
      g.fillRect(18, 318, 220, 10)
      g.fillStyle = `hsl(${hue}, 80%, 62%)`
      g.fillRect(18, 318, 2.2 * info.meter, 10)
      g.fillStyle = '#9aeaff'
      g.font = '600 15px system-ui, sans-serif'
      g.fillText('LATEST', 18, 366)
      g.fillStyle = '#ffffff'
      g.font = '500 17px system-ui, sans-serif'
      wrap(g, info.headline, 18, 392, 222, 23, 5)
      screenTex.needsUpdate = true
    }
    {
      const g = board.getContext('2d')!
      g.clearRect(0, 0, 1024, 384)
      g.fillStyle = 'rgba(10, 22, 30, 0.6)'
      g.fillRect(0, 0, 1024, 384)
      g.fillStyle = '#9aeaff'
      g.font = '600 34px system-ui, sans-serif'
      g.fillText('TODAY IN ALDER PARK', 44, 70)
      g.textAlign = 'right'
      g.fillText(clock, 980, 70)
      g.textAlign = 'left'
      g.fillStyle = `hsl(${hue}, 80%, 62%)`
      g.font = '700 150px system-ui, sans-serif'
      g.fillText(String(info.meter), 40, 240)
      g.fillStyle = '#ffffff'
      g.font = '500 28px system-ui, sans-serif'
      g.fillText('town empathy, from what people do here', 44, 290)
      g.font = '500 34px system-ui, sans-serif'
      wrap(g, info.headline, 330, 150, 650, 44, 3)
      g.fillStyle = '#9aeaff'
      g.font = '500 26px system-ui, sans-serif'
      g.fillText(`M1 maglev ${next}`, 44, 344)
      boardTex.needsUpdate = true
    }
  }

  const C = new THREE.Color()
  return {
    group,
    eta: () => eta,
    update(t, dt, dusk, focus, info) {
      const lit = Math.max(0, (dusk - 0.35) / 0.65)
      const tr = trainAt(t)
      eta = tr.eta
      train.position.x = tr.x
      trainLit.emissiveIntensity = lit * 1.6
      towerMat.emissiveIntensity = lit * 0.45
      line.color.set('#9aeaff').multiplyScalar(0.75 + lit * 0.6)
      for (const p of pods) {
        p.at += p.speed * dt
        if (p.at > p.to) p.at = p.from
        if (p.at < p.from) p.at = p.to
        if (p.axis === 'x') { p.o.position.set(p.at, 0.02, p.fixed); p.o.rotation.y = p.speed > 0 ? Math.PI / 2 : -Math.PI / 2 } else { p.o.position.set(p.fixed, 0.02, p.at); p.o.rotation.y = p.speed > 0 ? 0 : Math.PI }
      }
      for (const g of taxis) {
        const d = g.userData
        const a = d.a + t * d.sp
        g.position.set(Math.cos(a) * d.rx, d.y + Math.sin(t * 0.4 + d.a) * 1.5, 10 + Math.sin(a) * d.rz)
        const vx = -Math.sin(a) * d.rx * d.sp, vz = Math.cos(a) * d.rz * d.sp
        g.rotation.set(0, Math.atan2(vx, vz), -Math.sign(d.sp) * 0.12)
      }
      // in the evening the ground lights up around whoever is there, and dims behind them
      poolMat.opacity = lit
      pools.visible = lit > 0.01
      if (pools.visible) {
        const gx = Math.round(focus.x / 8) * 8, gz = Math.round(focus.z / 8) * 8
        let i = 0
        for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 2; iz++) {
          const x = gx + ix * 8, z = gz + iz * 8
          const k = Math.max(0, 1 - Math.hypot(x - focus.x, z - focus.z) / 17)
          pools.setMatrixAt(i, M.makeTranslation(x, 0.06, z))
          pools.setColorAt(i, C.setScalar(k * k * 0.55))
          i++
        }
        pools.instanceMatrix.needsUpdate = true
        pools.instanceColor!.needsUpdate = true
      }
      draw(info)
    },
  }
}
