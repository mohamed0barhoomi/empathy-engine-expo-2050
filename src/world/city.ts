/**
 * Builds Alder Park: streets, houses, the school, Fountain Square, the park
 * and the Engine pavilion. Everything is generated from the layout constants
 * below, with a fixed random seed so the town is identical on every visit.
 *
 * Map (x = east, z = south, metres):
 *   Alder Street runs north-south along x = 0.
 *   North of Mill Road (z = -22): houses.
 *   East of the street, z -12..44: the school and its yard.
 *   South of Park Road (z = 54): Fountain Square to the west, the park to the east.
 */
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as tex from './textures.ts'
import { BLOCKERS } from './future.ts'

const UP = new THREE.Vector3(0, 1, 0)

export interface City {
  group: THREE.Group
  /** Called every frame. `dusk` is 0 by day and 1 at night. */
  update: (t: number, dt: number, dusk: number) => void
}

export function buildCity(): City {
  const group = new THREE.Group()
  const r = tex.rng(2050)
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)]
  const tickers: ((t: number, dt: number, dusk: number) => void)[] = []

  /**
   * Static things are not added one by one. Their geometry is collected per
   * material and merged at the end, which turns well over a thousand draw calls
   * into a few dozen.
   */
  const bins = new Map<string, { mat: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[] }>()
  const collect = (geo: THREE.BufferGeometry, mat: THREE.Material, cast: boolean, receive: boolean) => {
    const key = `${mat.uuid}|${cast}|${receive}`
    let bin = bins.get(key)
    if (!bin) bins.set(key, (bin = { mat, cast, receive, geos: [] }))
    bin.geos.push(geo)
  }
  const add = <T extends THREE.Object3D>(o: T, shadow = true, receive = true): T => {
    o.updateMatrixWorld(true)
    if ((o as unknown as THREE.InstancedMesh).isInstancedMesh) {
      o.castShadow = shadow
      o.receiveShadow = receive
      o.matrixAutoUpdate = false
      group.add(o)
      return o
    }
    o.traverse((m) => {
      const mesh = m as THREE.Mesh
      if (!mesh.isMesh) return
      const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
      src.applyMatrix4(mesh.matrixWorld)
      const part = (start: number, count: number) => {
        const g = new THREE.BufferGeometry()
        for (const name of ['position', 'normal', 'uv']) {
          const a = src.attributes[name] as THREE.BufferAttribute
          g.setAttribute(name, new THREE.BufferAttribute((a.array as Float32Array).slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize))
        }
        return g
      }
      if (Array.isArray(mesh.material)) for (const gr of src.groups) collect(part(gr.start, gr.count), mesh.material[gr.materialIndex ?? 0], shadow, receive)
      else collect(part(0, src.attributes.position.count), mesh.material, shadow, receive)
    })
    return o
  }
  const bake = () => {
    for (const bin of bins.values()) {
      const merged = new THREE.Mesh(mergeGeometries(bin.geos, false), bin.mat)
      merged.castShadow = bin.cast
      merged.receiveShadow = bin.receive
      merged.matrixAutoUpdate = false
      group.add(merged)
    }
    bins.clear()
  }
  const std = (color: string | number, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, ...extra })
    // a photographed material brings its own relief and shininess (see textures.ts)
    const u = extra.map?.userData as { normal?: THREE.Texture | null; rough?: THREE.Texture | null } | undefined
    if (u?.normal) m.normalMap = u.normal
    if (u?.rough) {
      m.roughnessMap = u.rough
      m.roughness = 1
    }
    return m
  }
  const boxGeo = new THREE.BoxGeometry(1, 1, 1)
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const m = new THREE.Mesh(boxGeo, mat)
    m.scale.set(w, h, d)
    m.position.set(x, y, z)
    m.rotation.y = ry
    return m
  }

  /* ------------------------------------------------------------ ground */
  const grassTex = tex.grass(1)
  grassTex.repeat.set(1400 / tex.grassTile(), 1400 / tex.grassTile())
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), std('#cfe3c2', 1, { map: grassTex }))
  ground.rotation.x = -Math.PI / 2
  add(ground, false)

  // distant hills close the horizon
  const hillGeo = new THREE.IcosahedronGeometry(1, 2)
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r() * 0.2
    const rad = 330 + r() * 150
    const s = 70 + r() * 90
    const hill = new THREE.Mesh(hillGeo, std(new THREE.Color().setHSL(0.26 + r() * 0.05, 0.34, 0.25 + r() * 0.06).getHex(), 1))
    hill.position.set(Math.cos(a) * rad, -8, Math.sin(a) * rad)
    hill.scale.set(s * 1.5, s * (0.3 + r() * 0.25), s * 1.5)
    add(hill, false, false)
  }

  /* ------------------------------------------------------------- roads */
  const roadT = tex.smartRoad(3, true)
  const laneT = tex.smartRoad(4, false)
  const roadGlow: THREE.MeshStandardMaterial[] = []
  const lit = (t: { map: THREE.Texture; emissive: THREE.Texture }, rough = 0.9) => {
    const m = std(0xffffff, rough, { map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 0.1 })
    roadGlow.push(m)
    return m
  }
  const roadMat = lit(roadT)
  const laneMat = lit(laneT)
  const road = (x: number, z: number, w: number, len: number, alongX: boolean, mat = roadMat, y = 0.02) => {
    const g = new THREE.PlaneGeometry(w, len)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (len / 14))
    const m = new THREE.Mesh(g, mat)
    m.rotation.x = -Math.PI / 2
    if (alongX) m.rotation.z = Math.PI / 2
    m.position.set(x, y, z)
    add(m, false)
  }
  road(0, 5, 8, 290, false)
  road(-46, 5, 6, 290, false, laneMat)
  road(46, -76, 6, 110, false, laneMat)
  road(0, -22, 8, 240, true, roadMat, 0.03)
  road(0, 54, 8, 240, true, roadMat, 0.03)

  const crossMat = lit(tex.smartCrossing())
  for (const [x, z, alongX] of [[0, 8, false], [0, -15, false], [0, 47.5, false], [0, 61, false], [0, 80, false], [-9, 54, true], [9, 54, true]] as [number, number, boolean][]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.2), crossMat)
    m.rotation.x = -Math.PI / 2
    if (alongX) m.rotation.z = Math.PI / 2
    m.position.set(x, 0.045, z)
    add(m, false)
  }

  const paveLight = tex.paving('#d8d5cd', 5)
  const walkMat = std(0xffffff, 0.9, { map: paveLight })
  const slab = (x0: number, x1: number, z0: number, z1: number, h = 0.04, mat: THREE.Material = walkMat, tile = 6) => {
    const g = new THREE.BoxGeometry(x1 - x0, h, z1 - z0)
    const uv = g.attributes.uv
    // top face is the third of the six box faces
    for (let i = 8; i < 12; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0)) / tile, (uv.getY(i) * (z1 - z0)) / tile)
    const m = new THREE.Mesh(g, mat)
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2)
    add(m, false)
  }
  // beside the roadway, a lane for bicycles and scooters, then the footway
  const cycleTex = tex.cycleLane()
  const cycleMat = std(0xffffff, 0.8, { map: cycleTex })
  for (const [z0, z1] of [[-140, -26], [-18, 50], [58, 150]]) {
    slab(4, 7, z0, z1)
    slab(-7, -4, z0, z1)
    for (const x of [4.62, -4.62]) {
      const g = new THREE.PlaneGeometry(1.2, z1 - z0)
      const uv = g.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) * (z1 - z0)) / 9.6)
      const m = new THREE.Mesh(g, cycleMat)
      m.rotation.x = -Math.PI / 2
      m.position.set(x, 0.048, (z0 + z1) / 2)
      add(m, false)
    }
  }

  /* --------------------------------------------------------- buildings */
  // Alder Park in 2050. Same plots as the old town, but every building is now
  // stacked floors behind glass, with pale floor plates that reach out as
  // terraces and shade, rounded corners, and planting on every level.
  const FLOOR = 3.3
  const KINDS: tex.Facade2050[] = ['curtain', 'fins', 'panel', 'bronze', 'curtain', 'fins']
  const glassy = (fa: ReturnType<typeof tex.facade2050>) =>
    std(0xffffff, 1, { map: fa.map, emissiveMap: fa.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughnessMap: fa.orm, metalnessMap: fa.orm, metalness: 0.85 })
  const wallMats = KINDS.map((k, i) => glassy(tex.facade2050(k, 10 + i)))
  const shopMat = glassy(tex.facade2050('shop', 30))
  const litMats = [...wallMats, shopMat]
  const shellMats = ['#f3f1ec', '#ebe8e0', '#f6f4ef', '#e2e5e4'].map((c) => std(c, 0.62))
  const stone = shellMats[0]
  const dark = std('#2f2c2a', 0.7)
  const panelMat = std('#1f2c44', 0.3, { metalness: 0.6 })
  const timberTex = tex.wood('#b98a5a')
  const timber = timberTex ? std(0xffffff, 0.8, { map: timberTex }) : std('#b98a5a', 0.8)
  const roofGreen = std('#6d8a52', 1)
  const railGlass = std('#cfe6ea', 0.08, { transparent: true, opacity: 0.3, metalness: 0.2, depthWrite: false })
  const stripMat = std('#e8f8ff', 0.4, { emissive: '#aeeaff', emissiveIntensity: 0.2 })
  const doorGlass = std('#22343e', 0.08, { metalness: 0.8 })
  const signMats: THREE.MeshStandardMaterial[] = []
  const digital = (text: string, w: number, h: number, opts: { color?: string; sub?: string; pw?: number; ph?: number } = {}) => {
    const t = tex.digitalSign(text, { w: opts.pw ?? 768, h: opts.ph ?? 96, color: opts.color, sub: opts.sub })
    const m = std(0xffffff, 0.35, { map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.55, side: THREE.DoubleSide })
    signMats.push(m)
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)
  }

  /** The outline of a rounded rectangle seen from above, with the outward direction at each point. */
  const outline = (w: number, d: number, rad: number, seg = 5) => {
    const rr = Math.max(0.02, Math.min(rad, w / 2 - 0.01, d / 2 - 0.01))
    const pts: { x: number; z: number; nx: number; nz: number }[] = []
    const cs: [number, number, number][] = [[w / 2 - rr, d / 2 - rr, 0], [-(w / 2 - rr), d / 2 - rr, Math.PI / 2], [-(w / 2 - rr), -(d / 2 - rr), Math.PI], [w / 2 - rr, -(d / 2 - rr), Math.PI * 1.5]]
    for (const [cx, cz, a0] of cs) {
      for (let i = 0; i <= seg; i++) {
        const an = a0 + (i / seg) * (Math.PI / 2)
        pts.push({ x: cx + Math.cos(an) * rr, z: cz + Math.sin(an) * rr, nx: Math.cos(an), nz: Math.sin(an) })
      }
    }
    return pts
  }
  /**
   * A rounded block from y0 to y1. Its sides repeat a facade texture (two bays
   * wide, two floors high) a whole number of times around; group 0 is the sides,
   * group 1 the caps.
   */
  const prism = (w: number, d: number, rad: number, y0: number, y1: number, o: { floors?: number; row?: number; caps?: 'top' | 'both' | 'none'; seg?: number; taper?: number } = {}) => {
    const pts = outline(w, d, rad, o.seg)
    const k = o.taper ?? 1
    const n = pts.length
    const at = [0]
    for (let i = 0; i < n; i++) {
      const p = pts[i], q2 = pts[(i + 1) % n]
      at.push(at[i] + Math.hypot(q2.x - p.x, q2.z - p.z))
    }
    const per = at[n]
    const reps = Math.max(1, Math.round(per / 6.8))
    const vA = (o.row ?? 0) / 2
    const vB = vA + (o.floors ?? 1) / 2
    const pos: number[] = [], nor: number[] = [], uv: number[] = []
    for (let i = 0; i < n; i++) {
      const p = pts[i], q2 = pts[(i + 1) % n]
      const ua = (at[i] / per) * reps, ub = (at[i + 1] / per) * reps
      pos.push(p.x, y0, p.z, p.x * k, y1, p.z * k, q2.x * k, y1, q2.z * k, p.x, y0, p.z, q2.x * k, y1, q2.z * k, q2.x, y0, q2.z)
      nor.push(p.nx, 0, p.nz, p.nx, 0, p.nz, q2.nx, 0, q2.nz, p.nx, 0, p.nz, q2.nx, 0, q2.nz, q2.nx, 0, q2.nz)
      uv.push(ua, vA, ua, vB, ub, vB, ua, vA, ub, vB, ub, vA)
    }
    const sides = pos.length / 3
    const caps = o.caps ?? 'both'
    if (caps !== 'none') {
      for (let i = 0; i < n; i++) {
        const p = pts[i], q2 = pts[(i + 1) % n]
        pos.push(0, y1, 0, q2.x * k, y1, q2.z * k, p.x * k, y1, p.z * k)
        nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0)
        uv.push(0, 0, q2.x / 4, q2.z / 4, p.x / 4, p.z / 4)
      }
      if (caps === 'both') {
        for (let i = 0; i < n; i++) {
          const p = pts[i], q2 = pts[(i + 1) % n]
          pos.push(0, y0, 0, p.x, y0, p.z, q2.x, y0, q2.z)
          nor.push(0, -1, 0, 0, -1, 0, 0, -1, 0)
          uv.push(0, 0, p.x / 4, p.z / 4, q2.x / 4, q2.z / 4)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.addGroup(0, sides, 0)
    if (pos.length / 3 > sides) g.addGroup(sides, pos.length / 3 - sides, 1)
    return g
  }
  /** A rounded block in one material. */
  const solid = (w: number, d: number, rad: number, y0: number, y1: number, mat: THREE.Material, x = 0, z = 0, caps: 'top' | 'both' = 'both', seg = 5, taper = 1) => {
    const m = new THREE.Mesh(prism(w, d, rad, y0, y1, { caps, seg, taper }), [mat, mat])
    m.position.set(x, 0, z)
    return m
  }

  // planting on terraces and roofs: collected here, drawn as one instanced mesh further down
  const greens: number[][] = []
  const green = (x: number, y: number, z: number, s: number, tall = 0.72) => greens.push([x, y, z, s, tall])
  /**
   * Plants along the edge of a terrace or roof of the given size and corner
   * radius: clumps standing just inside the edge, and here and there something
   * hanging over it. They follow the rounded outline, so none stands on air.
   * `only` keeps them to the side facing that way; `avoid` is a block standing
   * on the terrace (centre and size, relative to the terrace) to keep clear of.
   */
  const plantEdge = (cx: number, cz: number, w: number, d: number, y: number, each: number, chance: number, only?: [number, number], rad = 0.3, avoid?: [number, number, number, number]) => {
    const pts = outline(w, d, rad, 6)
    let carry = each * r()
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]
      const len = Math.hypot(b.x - a.x, b.z - a.z)
      while (carry < len) {
        const t = carry / len
        carry += each
        let nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t
        const nl = Math.hypot(nx, nz) || 1
        nx /= nl
        nz /= nl
        if (only && nx * only[0] + nz * only[1] < 0.8) continue
        if (r() > chance) continue
        const s2 = 0.24 + r() * 0.22
        const hang = r() > 0.72
        const k = hang ? 0.06 : -0.55
        const px = a.x + (b.x - a.x) * t + nx * k, pz = a.z + (b.z - a.z) * t + nz * k
        if (!hang && avoid && Math.abs(px - avoid[0]) < avoid[2] / 2 + 0.3 && Math.abs(pz - avoid[1]) < avoid[3] / 2 + 0.3) continue
        if (hang) green(cx + px, y - s2 * 0.5, cz + pz, s2 * 0.8, 1.1)
        else green(cx + px, y + s2 * 0.5, cz + pz, s2)
      }
      carry -= len
    }
  }

  type Facing = 'e' | 'w' | 'n' | 's'
  const front = (face: Facing): [number, number] => [face === 'e' ? 1 : face === 'w' ? -1 : 0, face === 's' ? 1 : face === 'n' ? -1 : 0]
  const facingY = (fx: number, fz: number) => Math.atan2(fx, fz)

  /**
   * A home, or a shop with homes above it: each floor a glass room, set back a
   * little further than the one below, under a plate that carries the terrace
   * of the next. With \`shop\`, the ground floor is a tall shopfront under a
   * canopy with its name on a display.
   */
  const house = (x: number, z: number, w: number, d: number, floors: number, face: Facing, style = Math.floor(r() * KINDS.length), shop?: string) => {
    const g = new THREE.Group()
    const [fx, fz] = front(face)
    const side = fx !== 0
    const rad = shop ? 0.5 : pick([1.1, 1.7, 2.4, Math.min(w, d) / 2 - 0.4])
    const shell = pick(shellMats)
    const wall = wallMats[style]
    g.add(solid(w + (shop ? 0 : 0.5), d + (shop ? 0 : 0.5), rad + 0.2, 0, 0.2, shell, 0, 0, 'top'))
    let y = 0.2
    let bw = 0, bd = 0, ox = 0, oz = 0
    for (let fl = 0; fl < floors; fl++) {
      const ground = fl === 0
      const fh = ground && shop ? 4 : FLOOR
      const back = fl === 0 ? 0 : fl * (0.8 + r() * 0.5)
      const inset = shop ? (ground ? 0.25 : 0.9) : 1.1
      bw = w - (side ? 1.1 : inset) - Math.abs(fx) * back
      bd = d - (side ? inset : 1.1) - Math.abs(fz) * back
      ox = (-fx * back) / 2
      oz = (-fz * back) / 2
      const body = new THREE.Mesh(prism(bw, bd, rad, y, y + fh, { row: fl % 2, caps: 'none' }), [ground && shop ? shopMat : wall, wall])
      body.position.set(ox, 0, oz)
      g.add(body)
      // the plate above this floor reaches towards the street: shade below, terrace above
      const top = fl === floors - 1
      const reach = ground && shop ? 2 : top ? 0.9 : 1.3
      const pw = bw + 0.9 + Math.abs(fx) * reach, pd = bd + 0.9 + Math.abs(fz) * reach
      const px = ox + (fx * reach) / 2, pz = oz + (fz * reach) / 2
      const py = y + fh
      g.add(solid(pw, pd, rad + 0.5, py, py + 0.26, shell, px, pz))
      // a line of light under its street edge
      const edgeX = px + fx * (pw / 2 - 0.25), edgeZ = pz + fz * (pd / 2 - 0.25)
      const run = (side ? pd : pw) - 2 * rad - 1.2
      if (run > 1) g.add(box(side ? 0.1 : run, 0.05, side ? run : 0.1, stripMat, edgeX, py - 0.03, edgeZ))
      if (ground && shop) {
        const plate = digital(shop, Math.min(5.6, (side ? pd : pw) - 2.2), 0.56)
        plate.position.set(px + fx * (pw / 2 + 0.03), py + 0.13 + 0.42, pz + fz * (pd / 2 + 0.03))
        plate.rotation.y = facingY(fx, fz)
        g.add(plate, box(side ? 0.08 : Math.min(5.8, pw - 2), 0.72, side ? Math.min(5.8, pd - 2) : 0.08, dark, px + fx * (pw / 2 - 0.02), py + 0.13 + 0.42, pz + fz * (pd / 2 - 0.02)))
      } else if (!top) {
        // glass rail and planting along the terrace's street edge
        if (run > 1) g.add(box(side ? 0.04 : run + 0.8, 1, side ? run + 0.8 : 0.04, railGlass, px + fx * (pw / 2 - 0.12), py + 0.76, pz + fz * (pd / 2 - 0.12)))
        plantEdge(x + px, z + pz, pw, pd, py + 0.26, 1.25, 0.6, [fx, fz], rad + 0.5)
      } else {
        // the roof: planted, and either shaded by solar glass, lived on, or left as a garden
        g.add(solid(bw - 0.2, bd - 0.2, rad, py + 0.26, py + 0.36, roofGreen, ox, oz, 'top'))
        const what = r()
        if (what > 0.62) {
          for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(box(0.07, 1.5, 0.07, dark, ox + cx * (bw / 2 - 1.3), py + 1.1, oz + cz * (bd / 2 - 1.3)))
          const sun = solid(bw - 1.6, bd - 1.6, rad, py + 1.85, py + 1.93, panelMat, ox, oz)
          g.add(sun)
        } else if (what > 0.3) {
          const rw = Math.min(3.4, bw - 2.4), rd = Math.min(3.4, bd - 2.4)
          const room = new THREE.Mesh(prism(rw, rd, 0.8, py + 0.3, py + 2.7, { caps: 'none' }), [wall, wall])
          room.position.set(ox - fx * 0.8, 0, oz - fz * 0.8)
          g.add(room, solid(rw + 1.2, rd + 1.2, 1.2, py + 2.7, py + 2.9, shell, ox - fx * 0.8, oz - fz * 0.8))
          plantEdge(x + ox, z + oz, bw - 0.2, bd - 0.2, py + 0.34, 1.6, 0.45, [fx, fz], rad)
        } else {
          for (let i = 0; i < 4; i++) green(x + ox + (r() - 0.5) * (bw - 2.4), py + 0.7 + r() * 0.3, z + oz + (r() - 0.5) * (bd - 2.4), 0.6 + r() * 0.6)
        }
        plantEdge(x + ox, z + oz, bw - 0.2, bd - 0.2, py + 0.34, 1.7, 0.3, undefined, rad)
      }
      y = py + 0.26
    }
    // the way in, on the street side: a timber portal around a glass door
    {
      const gw = w - (side ? 1.1 : shop ? 0.25 : 1.1), gd = d - (side ? (shop ? 0.25 : 1.1) : 1.1)
      const flat = (side ? gd : gw) - 2 * rad
      const off = shop ? 0 : (r() - 0.5) * Math.max(0, flat - 2.2)
      const dx = fx * (gw / 2), dz = fz * (gd / 2)
      const at = (depth: number, across: number): [number, number] => [dx + fx * depth + (side ? 0 : across), dz + fz * depth + (side ? across : 0)]
      const [ax, az] = at(0.04, off)
      g.add(box(side ? 0.5 : 1.9, 2.75, side ? 1.9 : 0.5, timber, ax, 1.57, az))
      const [bx2, bz2] = at(0.3, off)
      g.add(box(side ? 0.06 : 1.4, 2.4, side ? 1.4 : 0.06, doorGlass, bx2, 1.4, bz2))
      const [cx2, cz2] = at(0.32, off)
      g.add(box(side ? 0.05 : 1.4, 0.05, side ? 1.4 : 0.05, stripMat, cx2, 2.68, cz2))
      const [sx2, sz2] = at(0.75, off)
      g.add(box(side ? 1.2 : 2.2, 0.16, side ? 2.2 : 1.2, stone, sx2, 0.08, sz2))
    }
    g.position.set(x, 0, z)
    add(g)
    return { h: y, style }
  }

  /**
   * A garden tower: homes stacked around a glass core, each floor on its own
   * plate. The plates differ in size and shift from floor to floor, so every
   * home has a planted terrace open to the sky.
   */
  const tower = (x: number, z: number, w: number, d: number, floors: number, face: Facing, style = Math.floor(r() * KINDS.length)) => {
    const g = new THREE.Group()
    const [fx, fz] = front(face)
    const shell = pick(shellMats)
    const cw = w - 2.6, cd = d - 2.6
    const rad = (Math.min(cw, cd) / 2) * (0.55 + r() * 0.4)
    const top = 0.2 + floors * FLOOR
    g.add(solid(w + 0.4, d + 0.4, rad + 1.2, 0, 0.2, shell, 0, 0, 'top'))
    // a taller, clear ground floor: the lobby and what the building shares
    const lobby = new THREE.Mesh(prism(cw, cd, rad, 0.2, 0.2 + FLOOR, { caps: 'none' }), [shopMat, shopMat])
    const core = new THREE.Mesh(prism(cw, cd, rad, 0.2 + FLOOR, top, { floors: floors - 1, caps: 'none' }), [wallMats[style], wallMats[style]])
    g.add(lobby, core)
    const phase = r() * 6.28
    for (let fl = 1; fl <= floors; fl++) {
      const py = 0.2 + fl * FLOOR - 0.24
      const ph = phase + fl * 0.85
      const roof = fl === floors
      const ex = roof ? 1.4 : 1.2 + 1.5 * (0.5 + 0.5 * Math.sin(ph))
      const ez = roof ? 1.4 : 1.2 + 1.5 * (0.5 + 0.5 * Math.cos(ph * 1.3))
      const sx = roof ? 0 : Math.sin(ph * 0.7) * 0.8, sz = roof ? 0 : Math.cos(ph * 0.9) * 0.8
      const pw = cw + ex * 2, pd = cd + ez * 2
      g.add(solid(pw, pd, rad + Math.min(ex, ez), py, py + 0.26, shell, sx, sz, 'both', 4))
      if (!roof) plantEdge(x + sx, z + sz, pw, pd, py + 0.26, 2.1, fl % 2 ? 0.5 : 0.34, undefined, rad + Math.min(ex, ez), [-sx, -sz, cw, cd])
    }
    // the roof garden, under a ring that carries the building's solar glass
    g.add(solid(cw + 1.6, cd + 1.6, rad + 0.8, top + 0.02, top + 0.14, roofGreen, 0, 0, 'top'))
    for (let i = 0; i < 5; i++) green(x + (r() - 0.5) * cw, top + 0.8 + r() * 0.5, z + (r() - 0.5) * cd, 0.8 + r() * 0.7)
    const ringR = Math.min(cw, cd) / 2 + 0.6
    const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.16, 8, 40), shell)
    ring.rotation.x = Math.PI / 2 + 0.16
    ring.rotation.z = r() * 3
    ring.position.set(0, top + 2.6, 0)
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(ringR * 0.8, ringR * 0.8, 0.06, 28), panelMat)
    disc.rotation.copy(ring.rotation)
    disc.rotation.x -= Math.PI / 2
    disc.position.copy(ring.position)
    g.add(ring, disc)
    for (const [cx, cz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) g.add(box(0.1, 2.6, 0.1, shell, cx * ringR * 0.55, top + 1.3, cz * ringR * 0.55))
    // the entrance
    const dx = fx * (cw / 2), dz = fz * (cd / 2)
    const side = fx !== 0
    g.add(box(side ? 0.5 : 2.4, 2.9, side ? 2.4 : 0.5, timber, dx, 1.65, dz), box(side ? 0.06 : 1.8, 2.5, side ? 1.8 : 0.06, doorGlass, dx + fx * 0.28, 1.45, dz + fz * 0.28))
    g.add(solid(side ? 3 : 4.6, side ? 4.6 : 3, 1.1, 3.05, 3.2, shell, dx + fx * 1.2, dz + fz * 1.2))
    g.position.set(x, 0, z)
    add(g)
  }

  const reserved = (x: number, z: number) =>
    (z > -30 && z < -14) || (z > 46 && z < 62) || // cross roads
    (x > 6 && x < 86 && z > -16 && z < 48) || // school
    (x > 6 && x < 90 && z > 56 && z < 130) || // park
    (x > -80 && x < -6 && z > 56 && z < 124) || // square and town hall
    (x > -22 && x < -6 && z > -16 && z < 48) // shop row

  // low homes along Alder Street, taller ones behind them, garden towers on the outer streets
  const COLUMNS: [number, Facing][] = [[-101, 'e'], [-79, 'e'], [-57, 'e'], [-35, 'w'], [-14.5, 'e'], [14.5, 'w'], [35, 'e'], [57, 'w'], [79, 'w'], [101, 'w']]
  for (const [x, face] of COLUMNS) {
    let n = 0
    for (let z = -136; z <= 166; z += 13.5) {
      n++
      if (reserved(x, z)) continue
      if (Math.abs(x) > 60 && r() > 0.78) continue
      const px = x + (r() - 0.5) * 1.2, pz = z + (r() - 0.5) * 1.5
      const w = 10 + r() * 2.2, d = 8.5 + r() * 2
      const ax = Math.abs(x)
      if (ax > 70 && n % 2 === 0) tower(px, pz, w, d, 6 + Math.floor(r() * 5), face)
      else if (ax > 50 && n % 3 === 0) tower(px, pz, w, d, 4 + Math.floor(r() * 2), face)
      else house(px, pz, w, d, ax > 50 ? 3 + (r() > 0.5 ? 1 : 0) : r() > 0.7 ? 3 : 2, face)
    }
  }

  // the shop row opposite the school: shopfronts under one line of canopies, homes above
  const awningMats = ['#f3f1ec', '#dfe9e6', '#f0e6d2', '#e2e5e4', '#f6f4ef'].map((c) => std(c, 0.7, { side: THREE.DoubleSide }))
  const shopNames = ['BAKERY', 'BOOKS', 'ALDER CAFÉ', 'REPAIR · REUSE', 'FLOWERS', 'PHARMACY']
  let shop = 0
  for (let z = -10.5; z < 44; z += 8.7) {
    house(-13, z, 9, 8.6, r() > 0.5 ? 3 : 2, 'e', shop % KINDS.length, shopNames[shop % shopNames.length])
    shop++
  }

  /* ------------------------------------------------------------ school */
  // the school: three glass floors behind timber fins, a planted roof under solar glass
  const school = new THREE.Group()
  const schoolWall = wallMats[1]
  const main = new THREE.Mesh(prism(26, 42, 3.2, 0, 11, { floors: 3, caps: 'none' }), [schoolWall, schoolWall])
  main.position.set(57, 0, 15)
  school.add(main)
  school.add(solid(27.4, 43.4, 3.6, 3.52, 3.8, stone, 57, 15), solid(27.4, 43.4, 3.6, 7.2, 7.48, stone, 57, 15), solid(28, 44, 3.9, 11, 11.4, stone, 57, 15))
  school.add(solid(24.6, 40.6, 2.8, 11.4, 11.52, roofGreen, 57, 15, 'top'))
  for (let i = 0; i < 9; i++) green(48 + r() * 4, 11.9 + r() * 0.4, -3 + i * 4.6 + r() * 2, 0.7 + r() * 0.6)
  plantEdge(57, 15, 28, 44, 11.4, 2.2, 0.4, undefined, 3.9)
  const wing = new THREE.Mesh(prism(8, 16, 1.8, 0, 7.4, { floors: 2, caps: 'none' }), [schoolWall, schoolWall])
  wing.position.set(42, 0, 34)
  school.add(wing, solid(9, 17, 2.2, 3.56, 3.8, stone, 42, 34), solid(9.2, 17.2, 2.3, 7.4, 7.7, stone, 42, 34), solid(7.4, 15.4, 1.6, 7.7, 7.8, roofGreen, 42, 34, 'top'))
  plantEdge(42, 34, 9.2, 17.2, 7.7, 1.5, 0.6, undefined, 2.3)
  // solar glass over the roof garden
  for (let i = 0; i < 5; i++) {
    const p = box(9, 0.08, 3.4, panelMat, 62, 13.4, -1 + i * 7.6)
    p.rotation.z = 0.22
    school.add(p, box(0.1, 1.5, 0.1, dark, 58.2, 12.2, -1 + i * 7.6), box(0.1, 2.5, 0.1, dark, 65.8, 12.7, -1 + i * 7.6))
  }
  // the entrance: steps up to glass doors under a long canopy, the name on a display
  school.add(solid(4.4, 13, 1.2, 0, 0.8, stone, 42.6, 14, 'top'))
  for (let i = 0; i < 5; i++) school.add(box(0.46, 0.16, 12, stone, 40.4 - i * 0.46, 0.72 - i * 0.16 - 0.08, 14))
  school.add(solid(7.4, 15.4, 3, 5.5, 5.82, stone, 41.2, 14))
  school.add(box(5.6, 0.05, 0.12, stripMat, 41, 5.47, 7.1), box(5.6, 0.05, 0.12, stripMat, 41, 5.47, 20.9))
  const colGeo = new THREE.CylinderGeometry(0.12, 0.16, 5.4, 12)
  for (const [z, lean] of [[9, 0.14], [19, -0.14]]) {
    const c = new THREE.Mesh(colGeo, stone)
    c.position.set(39.2, 2.8, z)
    c.rotation.x = lean
    school.add(c)
  }
  school.add(box(0.5, 4.1, 5.4, timber, 43.9, 2.85, 14), box(0.12, 3.6, 4.4, doorGlass, 43.62, 2.6, 14))
  const schoolSign = digital('ALDER PARK SCHOOL', 10.4, 1.1, { pw: 1024, ph: 108 })
  schoolSign.rotation.y = -Math.PI / 2
  schoolSign.position.set(37.46, 6.5, 14)
  school.add(schoolSign, box(0.1, 1.3, 10.8, dark, 37.54, 6.5, 14))
  add(school)

  // yard surface, court, fence, gate
  const yardTex = tex.paving('#d2d0c9', 8)
  slab(7, 44, -12, 44, 0.03, std(0xffffff, 0.92, { map: yardTex }), 7)
  const courtMesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 15.75), std(0xffffff, 0.85, { map: tex.court() }))
  courtMesh.rotation.x = -Math.PI / 2
  courtMesh.position.set(20, 0.045, 31.5)
  add(courtMesh, false)
  const metal = std('#c9cfd0', 0.4, { metalness: 0.7 })
  const hoop = (z: number, dir: number) => {
    const g = new THREE.Group()
    g.add(box(0.16, 3.4, 0.16, metal, 0, 1.7, 0), box(1.8, 1.1, 0.08, std('#f1e8da', 0.6), 0, 3.3, dir * 0.5), box(0.12, 0.12, 0.6, metal, 0, 3.1, dir * 0.25))
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 20), std('#d9634a', 0.5))
    ring.rotation.x = Math.PI / 2
    ring.position.set(0, 2.95, dir * 0.82)
    g.add(ring)
    g.position.set(20, 0, z)
    add(g)
  }
  hoop(23.2, 1)
  hoop(39.8, -1)

  const posts: [number, number][] = []
  const rail = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0)
    const ry = Math.atan2(x1 - x0, z1 - z0)
    // a low glass rail under a slim handrail, instead of bars
    add(box(0.03, 1.02, len, railGlass, (x0 + x1) / 2, 0.62, (z0 + z1) / 2, ry), false)
    add(box(0.07, 0.05, len, metal, (x0 + x1) / 2, 1.16, (z0 + z1) / 2, ry), false)
    for (let i = 0; i <= len; i += 2) posts.push([x0 + ((x1 - x0) * i) / len, z0 + ((z1 - z0) * i) / len])
  }
  rail(8, -12, 8, 3.6)
  rail(8, 12.4, 8, 44)
  rail(8, -12, 80, -12)
  rail(8, 44, 80, 44)
  const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 1.18, 0.06), metal, posts.length)
  const m4 = new THREE.Matrix4()
  posts.forEach(([x, z], i) => postMesh.setMatrixAt(i, m4.makeTranslation(x, 0.59, z)))
  add(postMesh)
  for (const z of [3.4, 12.6]) {
    add(solid(0.8, 0.8, 0.3, 0, 3.3, stone, 8, z))
    add(box(0.82, 0.06, 0.82, stripMat, 8, 2.9, z))
    const lampHead = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), std('#fff3d6', 0.4, { emissive: '#ffd9a0', emissiveIntensity: 0.2 }))
    lampHead.position.set(8, 3.6, z)
    add(lampHead, false)
  }
  // flag, bikes
  add(box(0.09, 8, 0.09, std('#d8d4cc', 0.4, { metalness: 0.6 }), 36, 4, 3.4))
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.1, 8, 1), std('#d9634a', 0.8, { side: THREE.DoubleSide }))
  flag.position.set(37, 7.3, 3.4)
  group.add(flag)
  tickers.push((t) => {
    const p = flag.geometry.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 3 + p.getX(i) * 2.4) * 0.12 * (p.getX(i) + 0.95))
    p.needsUpdate = true
  })
  for (let i = 0; i < 6; i++) {
    const hoopRack = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 16, Math.PI), metal)
    hoopRack.position.set(11.5, 0.1, 17 + i * 0.75)
    hoopRack.rotation.y = Math.PI / 2
    add(hoopRack)
  }

  /* ----------------------------------------------------- street things */
  const woodTex = tex.wood('#a06f48')
  const wood = woodTex ? std(0xffffff, 0.8, { map: woodTex }) : std('#8a5f3f', 0.8)
  const bench = (x: number, z: number, ry: number) => {
    // a seat of timber on a pale rounded base, with a line of light under its front edge
    const g = new THREE.Group()
    g.add(solid(2.1, 0.56, 0.24, 0, 0.38, stone, 0, 0), box(1.96, 0.05, 0.52, wood, 0, 0.405, 0), box(1.96, 0.4, 0.05, wood, 0, 0.72, -0.26))
    for (const sx of [-0.85, 0.85]) g.add(box(0.06, 0.4, 0.06, stone, sx, 0.6, -0.27))
    g.add(box(1.8, 0.03, 0.04, stripMat, 0, 0.05, 0.29))
    g.position.set(x, 0.03, z)
    g.rotation.y = ry
    add(g)
  }
  // rotation.y turns the seat's front (+z) to face that direction
  bench(33, 29, -Math.PI / 2)
  bench(33, 35, -Math.PI / 2)
  bench(-41, 86, Math.PI / 2)
  bench(-27.5, 86, Math.PI / 2)
  bench(-34, 79, 0)
  bench(-34, 93, Math.PI)
  bench(20, 84, Math.PI)
  bench(44, 86, 0.4)
  bench(-6.2, -60, Math.PI / 2)
  bench(6.2, 30, -Math.PI / 2)

  const lampSpots: [number, number][] = []
  for (let z = -124; z <= 124; z += 27) {
    if (Math.abs(z + 22) < 8 || Math.abs(z - 54) < 8 || Math.abs(z - 8) < 7) continue
    lampSpots.push([(Math.round(z / 27) % 2 ? 1 : -1) * 4.5, z])
  }
  lampSpots.push([-12, 64], [-12, 110], [-56, 64], [-56, 110], [-24, 91], [-44, 80], [12, 70], [19, 112], [40, 108], [14, 20], [38, 42], [30, -8], [10.4, 76.4])
  // street lights: a slim mast under a disc that collects sun by day and gives light by night
  const poleGeo = new THREE.CylinderGeometry(0.04, 0.07, 5.2, 8)
  const poles = new THREE.InstancedMesh(poleGeo, metal, lampSpots.length)
  const headGeo = new THREE.CylinderGeometry(0.46, 0.4, 0.07, 20)
  const headMat = std('#fff6e4', 0.4, { emissive: '#ffe2b4', emissiveIntensity: 0 })
  const heads = new THREE.InstancedMesh(headGeo, headMat, lampSpots.length)
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.56, 0.5, 0.05, 20), panelMat, lampSpots.length)
  const glowTex = tex.glow('rgba(255,224,170,1)', 'rgba(255,200,130,0)')
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })
  lampSpots.forEach(([x, z], i) => {
    poles.setMatrixAt(i, m4.makeTranslation(x, 2.6, z))
    heads.setMatrixAt(i, m4.makeTranslation(x, 5.2, z))
    caps.setMatrixAt(i, m4.makeTranslation(x, 5.27, z))
    const sp = new THREE.Sprite(glowMat)
    sp.position.set(x, 5.05, z)
    sp.scale.setScalar(4.6)
    group.add(sp)
  })
  add(poles)
  add(heads, false)
  add(caps, false)

  /* -------------------------------------------------------------- trees */
  const treeSpots: [number, number, number][] = []
  const blocked = (x: number, z: number) =>
    Math.abs(x) < 4.2 || (Math.abs(x + 68) < 5 && z < 48) || (Math.abs(x - 68) < 5 && z < -28) || (Math.abs(x + 46) < 3.5) || (Math.abs(x - 46) < 3.5 && z < -20) || Math.abs(z + 22) < 4.5 || Math.abs(z - 54) < 4.5
  // street trees
  for (let z = -130; z <= 140; z += 13.5) {
    if (Math.abs(z + 22) < 9 || Math.abs(z - 54) < 9 || (z > 0 && z < 16) || (z > 70 && z < 96)) continue
    treeSpots.push([6.2, z + 6.5, 0.85 + r() * 0.3], [-6.2, z + 6.5, 0.85 + r() * 0.3])
  }
  // each street tree stands in a planted bed that takes the rain off the footway
  for (const [x, z] of treeSpots) {
    add(solid(1.5, 2.8, 0.5, 0, 0.3, stone, x + Math.sign(x) * 0.25, z, 'top'))
    add(solid(1.2, 2.5, 0.4, 0.3, 0.33, roofGreen, x + Math.sign(x) * 0.25, z, 'top'), false)
    for (const dz of [-0.85, 0.85]) if (r() > 0.25) green(x + Math.sign(x) * 0.25, 0.5, z + dz + (r() - 0.5) * 0.3, 0.3 + r() * 0.16)
  }
  // school yard
  treeSpots.push([15, -6, 1.2], [26, -8, 1.3], [36, -6, 1.1], [11.5, 41, 1.1], [31, 41.5, 1.2], [74, 40, 1.3], [76, -8, 1.3], [38.5, 21, 0.9])
  // square
  treeSpots.push([-56, 72, 1.2], [-56, 102, 1.2], [-13, 100, 1.1], [-13, 68, 1.0], [-46, 108, 1.1], [-22, 108, 1.1])
  // park
  for (let i = 0; i < 70; i++) {
    const x = 12 + r() * 74
    const z = 62 + r() * 64
    if (Math.hypot(x - 56, z - 98) < 14 || Math.hypot(x - 30, z - 104) < 9.5) continue
    if (x < 26 && z > 72 && z < 100) continue // keep the drone's corridor and the bus stop clear
    if (Math.abs(z - (60 + (x - 8) * 0.55)) < 2.5) continue // the diagonal path
    treeSpots.push([x, z, 0.9 + r() * 0.8])
  }
  // gardens and outskirts
  for (let i = 0; i < 260; i++) {
    const x = (r() - 0.5) * 290
    const z = (r() - 0.5) * 380 + 10
    if (blocked(x, z)) continue
    if (x > 6 && x < 82 && z > -14 && z < 46) continue
    if (x > -64 && x < -6 && z > 58 && z < 118) continue
    if (x > 6 && x < 90 && z > 56 && z < 130) continue
    const col = COLUMNS.some(([cx]) => Math.abs(x - cx) < 7.5)
    if (col && Math.abs(x) < 110 && z > -142 && z < 172 && !reserved(x, z)) continue
    treeSpots.push([x, z, 0.8 + r() * 0.9])
  }
  for (let i = 0; i < 120; i++) {
    const a = r() * Math.PI * 2
    const rad = 170 + r() * 130
    treeSpots.push([Math.cos(a) * rad, Math.sin(a) * rad * 1.15, 1 + r() * 1.2])
  }

  const wind = { value: 0 }
  const sway = (mat: THREE.MeshStandardMaterial, amount: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWind = wind
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWind;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vec3 wp = (instanceMatrix * vec4(position, 1.0)).xyz;
             float ph = wp.x * 0.35 + wp.z * 0.27;
             transformed.x += sin(uWind * 1.3 + ph) * ${amount.toFixed(3)} * (0.4 + position.y);
             transformed.z += cos(uWind * 1.1 + ph * 1.3) * ${amount.toFixed(3)} * (0.4 + position.y);
           #endif`,
        )
    }
    return mat
  }
  // lumpy, smooth canopy: weld the sphere, then push each vertex in or out a little
  const rawLeaf = new THREE.IcosahedronGeometry(1, 2)
  rawLeaf.deleteAttribute('uv')
  rawLeaf.deleteAttribute('normal')
  const leafGeo = mergeVertices(rawLeaf)
  {
    const p = leafGeo.attributes.position
    const lr = tex.rng(9)
    for (let i = 0; i < p.count; i++) {
      const s = 0.92 + lr() * 0.16
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s)
    }
    leafGeo.computeVertexNormals()
  }
  const barkTex = tex.bark()
  barkTex?.repeat.set(2, 2)
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 1, 7), barkTex ? std('#b9a696', 0.95, { map: barkTex }) : std('#5e4636', 0.95), treeSpots.length)
  const leaves = new THREE.InstancedMesh(leafGeo, sway(std(0xffffff, 0.9), 0.05), treeSpots.length * 3)
  const q = new THREE.Quaternion()
  const s3 = new THREE.Vector3()
  const p3 = new THREE.Vector3()
  const col = new THREE.Color()
  treeSpots.forEach(([x, z, s], i) => {
    const th = 2.2 * s
    trunks.setMatrixAt(i, m4.compose(p3.set(x, th / 2, z), q.identity(), s3.set(s, th, s)))
    const hue = 0.2 + r() * 0.1
    const autumn = r() > 0.88
    for (let k = 0; k < 3; k++) {
      const rad = (1.5 - k * 0.28) * s * (0.9 + r() * 0.25)
      q.setFromAxisAngle(UP, r() * 6.28)
      leaves.setMatrixAt(i * 3 + k, m4.compose(p3.set(x + (r() - 0.5) * s * 1.1, th + rad * 0.55 + k * s * 0.75, z + (r() - 0.5) * s * 1.1), q, s3.set(rad, rad * 0.82, rad)))
      col.setHSL(autumn ? 0.09 + r() * 0.04 : hue, autumn ? 0.6 : 0.36 + r() * 0.12, 0.3 + r() * 0.1 + k * 0.035)
      leaves.setColorAt(i * 3 + k, col)
    }
  })
  add(trunks)
  add(leaves)

  // hedges and bushes in front gardens
  const bushSpots: [number, number, number][] = []
  for (let z = -134; z <= 160; z += 4.5) {
    for (const x of [8.4, -8.4]) {
      if (reserved(x * 1.8, z) || r() > 0.55) continue
      bushSpots.push([x + (r() - 0.5) * 0.8, z, 0.5 + r() * 0.45])
    }
  }
  for (let i = 0; i < 46; i++) bushSpots.push([12 + r() * 70, 62 + r() * 62, 0.5 + r() * 0.7])
  for (const [x, z] of [[9.4, -3], [9.4, 20], [9.4, 28], [9.4, 36], [44.6, 4], [44.6, 24]]) bushSpots.push([x, z, 0.8])
  const bushes = new THREE.InstancedMesh(leafGeo, sway(std(0xffffff, 0.95), 0.012), bushSpots.length)
  bushSpots.forEach(([x, z, s], i) => {
    if (Math.hypot(x - 56, z - 98) < 12.5 || Math.hypot(x - 30, z - 104) < 9 || (x < 26 && z > 72 && z < 100 && x > 6)) s = 0.001
    bushes.setMatrixAt(i, m4.compose(p3.set(x, s * 0.55, z), q.setFromAxisAngle(UP, r() * 6), s3.set(s * 1.25, s * 0.8, s * 1.25)))
    bushes.setColorAt(i, col.setHSL(0.24 + r() * 0.07, 0.4, 0.26 + r() * 0.08))
  })
  add(bushes)

  /* ------------------------------------------------------------- square */
  const squareTex = tex.paving('#dedbd3', 12, 'floor_pavement')
  slab(-62, -7, 60, 118, 0.035, std(0xffffff, 0.88, { map: squareTex }), 7)
  // north and south rows: shops and studios that open onto the square
  const squareNames = ['TEA HOUSE', 'MAKER LAB', 'CLINIC', 'GROCER', 'STUDIO']
  let k = 0
  for (let x = -56.5; x < -14; x += 8.7) {
    house(x, 63.6, 8.6, 7.2, k % 2 ? 3 : 2, 's', (k + 1) % KINDS.length, squareNames[k % squareNames.length])
    house(x, 121.4, 8.6, 7.2, k % 2 ? 2 : 3, 'n', (k + 3) % KINDS.length)
    k++
  }
  // the civic hall: a long glass hall under a planted roof, and a slim tower that still carries the town clock
  const hallWall = wallMats[0]
  const hall = new THREE.Mesh(prism(12, 32, 2.6, 0, 10.5, { floors: 3, caps: 'none' }), [hallWall, hallWall])
  hall.position.set(-69, 0, 89)
  add(hall)
  add(solid(13.2, 33.2, 3, 3.4, 3.66, stone, -69, 89))
  add(solid(13.2, 33.2, 3, 6.9, 7.16, stone, -69, 89))
  add(solid(13.8, 33.8, 3.3, 10.5, 10.9, stone, -69, 89))
  add(solid(11, 31, 2.2, 10.9, 11, roofGreen, -69, 89, 'top'), false)
  plantEdge(-69, 89, 13.8, 33.8, 10.9, 2, 0.45, undefined, 3.3)
  for (let i = 0; i < 6; i++) green(-69 + (r() - 0.5) * 7, 11.5 + r() * 0.5, 76 + i * 5 + r() * 2, 0.8 + r() * 0.6)
  add(solid(5.4, 5.4, 1, 0, 24, stone, -64.5, 89))
  add(box(0.08, 13, 1.1, doorGlass, -61.78, 8.6, 89), false)
  for (const [rad, y] of [[3.4, 24.6], [2.5, 25.9], [1.5, 27]]) {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.1, 8, 48), stone)
    crown.rotation.x = Math.PI / 2
    crown.position.set(-64.5, y, 89)
    add(crown)
  }
  add(box(0.1, 4.6, 0.1, stone, -64.5, 26.3, 89))
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), stripMat)
  beacon.position.set(-64.5, 28.7, 89)
  add(beacon, false)
  // its entrance on the square
  add(solid(4.6, 9, 1.6, 4.1, 4.36, stone, -61.2, 103))
  add(box(0.5, 3.4, 4.2, timber, -62.95, 1.9, 103))
  add(box(0.1, 3, 3.4, doorGlass, -62.68, 1.7, 103))
  const hallSign = digital('CIVIC HALL', 5, 0.6, { sub: 'ALDER PARK · OPEN TO ALL' , ph: 150 })
  hallSign.rotation.y = Math.PI / 2
  hallSign.position.set(-58.86, 4.8, 103)
  add(hallSign, false)
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), std('#f6efdf', 0.6))
  clockFace.position.set(-61.75, 18.5, 89)
  clockFace.rotation.y = Math.PI / 2
  add(clockFace, false)
  for (let h = 0; h < 12; h++) {
    const an = (h / 12) * Math.PI * 2
    const mark = box(0.02, h % 3 ? 0.16 : 0.3, h % 3 ? 0.05 : 0.08, dark, -61.73, 18.5 + Math.cos(an) * 1.42, 89 + Math.sin(an) * 1.42)
    mark.rotation.x = an
    add(mark, false)
  }
  const handA = box(0.03, 1.3, 0.12, dark, -61.7, 18.5, 89)
  void k
  const handB = box(0.03, 0.9, 0.16, dark, -61.68, 18.5, 89)
  group.add(handA, handB)
  tickers.push((t) => {
    handA.rotation.x = -t * 0.05
    handB.rotation.x = -t * 0.05 / 12 + 1
  })

  // fountain
  const water = std('#6fb0bd', 0.12, { metalness: 0.2, transparent: true, opacity: 0.88 })
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.62, 48), stone)
  basin.position.set(-34, 0.43, 86)
  add(basin)
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.75, 3.75, 0.1, 48), water)
  pool.position.set(-34, 0.72, 86)
  add(pool, false)
  // a low disc the jets rise from, inside a ring of light at the water's edge
  const jetDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.5, 32), stone)
  jetDisc.position.set(-34, 0.95, 86)
  add(jetDisc)
  const edgeRing = new THREE.Mesh(new THREE.TorusGeometry(3.78, 0.045, 6, 64), stripMat)
  edgeRing.rotation.x = Math.PI / 2
  edgeRing.position.set(-34, 0.79, 86)
  add(edgeRing, false)
  const N = 220
  const sprayPos = new Float32Array(N * 3)
  const sprayVel = new Float32Array(N * 3)
  const sprayLife = (i: number) => (i % 3 === 0 ? 1.5 : 0.95)
  const sprayAge = new Float32Array(N).map((_, i) => r() * sprayLife(i))
  for (let i = 0; i < N; i++) sprayPos[i * 3 + 1] = -5
  const sprayGeo = new THREE.BufferGeometry()
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3))
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ map: tex.glow('rgba(235,248,255,1)', 'rgba(235,248,255,0)'), size: 0.2, transparent: true, opacity: 0.6, depthWrite: false }))
  spray.frustumCulled = false
  group.add(spray)
  tickers.push((_t, dt) => {
    for (let i = 0; i < N; i++) {
      sprayAge[i] += dt
      if (sprayAge[i] > sprayLife(i)) {
        sprayAge[i] = 0
        const a = (i / N) * Math.PI * 2 * 7
        const sp = i % 3 === 0 ? 0.15 : 1
        sprayPos.set([-34 + Math.cos(a) * 0.5, 1.25, 86 + Math.sin(a) * 0.5], i * 3)
        sprayVel.set([Math.cos(a) * sp, i % 3 === 0 ? 5.4 : 3.2, Math.sin(a) * sp], i * 3)
      }
      sprayVel[i * 3 + 1] -= 7.5 * dt
      for (let c = 0; c < 3; c++) sprayPos[i * 3 + c] += sprayVel[i * 3 + c] * dt
    }
    sprayGeo.attributes.position.needsUpdate = true
  })

  // café tables under umbrellas
  const tableGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.05, 20)
  const umbGeo = new THREE.ConeGeometry(1.75, 0.6, 24, 1, true)
  let u = 0
  for (let x = -52; x <= -18; x += 6.8) {
    const g = new THREE.Group()
    const top = new THREE.Mesh(tableGeo, std('#f1e8da', 0.5))
    top.position.y = 0.74
    g.add(top, box(0.07, 0.74, 0.07, dark, 0, 0.37, 0), box(0.06, 2.5, 0.06, dark, 0, 1.25, 0))
    // a canopy that opens upwards like a flower and collects the sun
    const umb = new THREE.Mesh(umbGeo, awningMats[u++ % awningMats.length])
    umb.rotation.x = Math.PI
    umb.position.y = 2.75
    const sun = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.03, 20), panelMat)
    sun.position.y = 3.06
    g.add(umb, sun)
    for (const sx of [-0.95, 0.95]) g.add(box(0.42, 0.05, 0.42, wood, sx, 0.385, 0), box(0.05, 0.45, 0.42, wood, sx * 1.22, 0.63, 0), box(0.36, 0.36, 0.36, dark, sx, 0.18, 0))
    g.position.set(x, 0.035, 72.6)
    add(g)
  }

  /* --------------------------------------------------------------- park */
  const gravel = std('#e7e3d9', 0.9)
  const pathA = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 96), gravel)
  pathA.rotation.x = -Math.PI / 2
  pathA.rotation.z = -Math.atan2(1, 0.55)
  pathA.position.set(46, 0.03, 81)
  add(pathA, false)
  const pathB = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 60), gravel)
  pathB.rotation.x = -Math.PI / 2
  pathB.position.set(18, 0.035, 96)
  add(pathB, false)
  const pond = new THREE.Mesh(new THREE.CircleGeometry(11, 48), water)
  pond.rotation.x = -Math.PI / 2
  pond.scale.set(1.25, 0.85, 1)
  pond.position.set(56, 0.05, 98)
  add(pond, false)
  const shore = new THREE.Mesh(new THREE.RingGeometry(10.8, 12.2, 48), stone)
  shore.rotation.x = -Math.PI / 2
  shore.scale.set(1.25, 0.85, 1)
  shore.position.set(56, 0.04, 98)
  add(shore, false)

  // bus shelter: open to the street on its west side
  const glass = std('#bcd6dc', 0.1, { transparent: true, opacity: 0.32, metalness: 0.3 })
  const shelter = new THREE.Group()
  shelter.add(solid(2.3, 4.8, 0.9, 2.5, 2.62, stone, 0, 0), box(1.9, 0.04, 0.1, stripMat, 0, 2.48, -2.1), box(0.05, 2.3, 4, glass, 0.78, 1.35, 0), box(1.5, 2.3, 0.05, glass, 0, 1.35, 2.02))
  for (const [px, pz] of [[0.78, -2], [0.78, 2], [-0.7, 2], [-0.7, -2]]) shelter.add(box(0.08, 2.5, 0.08, dark, px, 1.25, pz))
  shelter.add(box(0.5, 0.07, 3.2, wood, 0.35, 0.385, -0.1), box(0.07, 0.36, 0.07, dark, 0.35, 0.18, -1.5), box(0.07, 0.36, 0.07, dark, 0.35, 0.18, 1.3))
  shelter.add(box(0.08, 3, 0.08, dark, -0.6, 1.5, -2.9))
  const busPlate = digital('LINE 4', 0.9, 0.6, { pw: 256, ph: 170, sub: 'Alder Park · shuttle' })
  busPlate.rotation.y = -Math.PI / 2
  busPlate.position.set(-0.6, 2.75, -2.9)
  shelter.add(busPlate)
  shelter.position.set(9.3, 0.04, 78.2)
  add(shelter)
  slab(7, 11.2, 74.6, 82.2)

  /* ----------------------------------------------------------- pavilion */
  const pav = new THREE.Group()
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.3, 0.5, 48), stone)
  deck.position.y = 0.25
  pav.add(deck)
  const colThin = new THREE.CylinderGeometry(0.13, 0.13, 5.2, 10)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const c = new THREE.Mesh(colThin, std('#f4ecdd', 0.5))
    c.position.set(Math.cos(a) * 6.3, 3.1, Math.sin(a) * 6.3)
    pav.add(c)
  }
  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(6.3, 0.22, 10, 64), std('#f4ecdd', 0.5))
  ringTop.rotation.x = Math.PI / 2
  ringTop.position.y = 5.75
  pav.add(ringTop)
  // an open crown instead of a roof: the Core is meant to be seen from the air too
  for (const [rad, y] of [[4.6, 6.5], [2.8, 7.1]]) {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.1, 8, 64), std('#f4ecdd', 0.5))
    crown.rotation.x = Math.PI / 2
    crown.position.y = y
    pav.add(crown)
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const rib = box(0.07, 0.07, 3.9, std('#f4ecdd', 0.5), Math.cos(a) * 4.55, 6.42, Math.sin(a) * 4.55, -a + Math.PI / 2)
    rib.rotation.x = 0.36
    rib.rotation.order = 'YXZ'
    pav.add(rib)
  }
  pav.position.set(30, 0, 104)
  add(pav)
  // the Core: the Engine's warm heart, the one obviously "2050" object in town
  const coreMat = std('#ff9a50', 0.35, { emissive: '#ff6a30', emissiveIntensity: 1.1 })
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 4), coreMat)
  core.position.set(30, 3.1, 104)
  group.add(core)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow('rgba(255,170,100,1)', 'rgba(255,140,70,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }))
  halo.position.copy(core.position)
  halo.scale.setScalar(9)
  group.add(halo)
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(2, 0.03, 8, 80), std('#fff3d6', 0.3, { emissive: '#ffd9a0', emissiveIntensity: 1 }))
  orbit.position.copy(core.position)
  group.add(orbit)
  const orbit2 = orbit.clone()
  orbit2.scale.setScalar(1.3)
  group.add(orbit2)
  tickers.push((t) => {
    const pulse = 1 + Math.sin(t * 1.4) * 0.05
    core.scale.setScalar(pulse)
    core.position.y = 3.1 + Math.sin(t * 0.7) * 0.15
    coreMat.emissiveIntensity = 1 + Math.sin(t * 1.4) * 0.25
    orbit.rotation.set(t * 0.5, t * 0.3, 0)
    orbit2.rotation.set(1 + t * 0.35, 0, t * 0.45)
  })
  const pavSign = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.48), std(0xffffff, 0.7, { map: tex.sign('EMPATHY ENGINE', { w: 1024, h: 160, bg: '#f4ecdd', fg: '#b5563c' }), side: THREE.DoubleSide }))
  pavSign.position.set(23.6, 1.25, 104.6)
  pavSign.rotation.y = -Math.PI / 2 - 0.55
  add(pavSign, false)
  add(box(0.08, 1.05, 0.08, dark, 23.6, 0.52, 104.6))

  /* ------------------------------------------------------- moving things */
  // driverless, electric, shared: a rounded shell under one piece of glass
  const carColors = ['#f1efe9', '#58a7a8', '#cfd6d8', '#e6d3b0', '#e4775c', '#8a959b', '#f6f4ef']
  const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.2, 16)
  wheelGeo.rotateZ(Math.PI / 2)
  const lightMat = std('#fff6dd', 0.3, { emissive: '#ffe9b8', emissiveIntensity: 0.3 })
  const tailMat = std('#ff6a55', 0.4, { emissive: '#ff3a2a', emissiveIntensity: 0.4 })
  const podGlass = std('#3c5560', 0.05, { metalness: 0.92 })
  const car = (color: string) => {
    const g = new THREE.Group()
    const paint = std(color, 0.28, { metalness: 0.35 })
    g.add(solid(1.7, 3.9, 0.6, 0.2, 0.5, paint, 0, 0, 'both', 6, 1.08))
    g.add(solid(1.84, 4.2, 0.66, 0.5, 0.95, paint, 0, 0, 'top', 6, 0.97))
    g.add(solid(1.74, 3.7, 0.8, 0.95, 1.52, podGlass, 0, -0.05, 'top', 6, 0.74))
    g.add(solid(1.2, 2.5, 0.55, 1.52, 1.56, paint, 0, -0.05, 'top', 6, 0.9))
    for (const [x, z] of [[-0.84, 1.3], [0.84, 1.3], [-0.84, -1.3], [0.84, -1.3]]) {
      const w = new THREE.Mesh(wheelGeo, dark)
      w.position.set(x, 0.31, z)
      g.add(w)
    }
    g.add(box(0.58, 0.06, 0.05, lightMat, 0, 0.74, 2.04), box(0.58, 0.06, 0.05, tailMat, 0, 0.74, -2.04), box(1.86, 0.03, 2.6, stripMat, 0, 0.56, 0))
    return g
  }
  // parked cars, static
  for (let z = -124; z < -34; z += 15) {
    if (r() > 0.6) continue
    const c = car(pick(carColors))
    c.position.set(r() > 0.5 ? 3 : -3, 0.02, z + r() * 6)
    c.rotation.y = c.position.x > 0 ? 0 : Math.PI
    add(c)
    // a charging post beside each bay
    const cx = c.position.x > 0 ? 4.25 : -4.25
    add(solid(0.2, 0.2, 0.08, 0, 1.1, stone, cx, c.position.z))
    add(box(0.21, 0.08, 0.21, stripMat, cx, 0.95, c.position.z), false)
  }
  // traffic on the two cross roads and the west lane; none on the drone's own street
  interface Mover { o: THREE.Object3D; axis: 'x' | 'z'; fixed: number; lane: number; from: number; to: number; speed: number; at: number }
  const movers: Mover[] = []
  const drive = (o: THREE.Object3D, axis: 'x' | 'z', fixed: number, lane: number, speed: number, start: number, from = -125, to = 125) => {
    o.traverse((m) => {
      if ((m as THREE.Mesh).isMesh) m.castShadow = true
    })
    group.add(o)
    movers.push({ o, axis, fixed, lane, from, to, speed, at: start })
  }
  drive(car(carColors[0]), 'x', -22, 1.9, 8, -90)
  drive(car(carColors[2]), 'x', -22, -1.9, -7, 60)
  drive(car(carColors[3]), 'x', 54, 1.9, 7.5, 20)
  drive(car(carColors[4]), 'x', 54, -1.9, -8.5, -40)
  drive(car(carColors[6]), 'z', -46, 1.4, 6, -100, -135, 145)
  drive(car(carColors[5]), 'z', -46, -1.4, -6.5, 80, -135, 145)
  // the quiet electric shuttle, line 4
  const bus = new THREE.Group()
  const shuttleMat = std(0xffffff, 0.3, { map: tex.shuttleBand(), metalness: 0.2 })
  const hull = new THREE.Mesh(prism(2.4, 8.6, 1.05, 0.34, 2.95, { floors: 2, caps: 'both', seg: 6 }), [shuttleMat, std('#f3f1ec', 0.4)])
  bus.add(hull, solid(1.9, 7.2, 0.8, 2.95, 3.02, panelMat, 0, 0, 'top', 6))
  bus.add(box(0.5, 0.07, 0.05, lightMat, 0, 0.9, 4.31), box(0.5, 0.07, 0.05, tailMat, 0, 0.9, -4.31))
  for (const [x, z] of [[-1.1, 2.9], [1.1, 2.9], [-1.1, -2.9], [1.1, -2.9]]) {
    const w = new THREE.Mesh(wheelGeo, dark)
    w.scale.setScalar(1.2)
    w.position.set(x, 0.38, z)
    bus.add(w)
  }
  drive(bus, 'x', 54, 1.9, 5.5, -110)
  tickers.push((_t, dt) => {
    for (const m of movers) {
      m.at += m.speed * dt
      if (m.at > m.to) m.at = m.from
      if (m.at < m.from) m.at = m.to
      if (m.axis === 'x') {
        m.o.position.set(m.at, 0.02, m.fixed + m.lane)
        m.o.rotation.y = m.speed > 0 ? Math.PI / 2 : -Math.PI / 2
      } else {
        m.o.position.set(m.fixed + m.lane, 0.02, m.at)
        m.o.rotation.y = m.speed > 0 ? 0 : Math.PI
      }
    }
  })

  // birds: a loose flock circling over the square and park
  const birdGeo = new THREE.BufferGeometry()
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.6, 0, 0.1, 0, 0, -0.25, 0, 0, 0.2, 0.6, 0, 0.1, 0, 0, 0.2, 0, 0, -0.25], 3))
  const birdMat = new THREE.MeshBasicMaterial({ color: '#3a3430', side: THREE.DoubleSide })
  const birds = Array.from({ length: 16 }, (_, i) => {
    const b = new THREE.Mesh(birdGeo, birdMat)
    b.userData = { a: r() * 6.28, rad: 30 + r() * 50, y: 26 + r() * 22, sp: 0.1 + r() * 0.08, cx: i % 2 ? -20 : 30, cz: i % 2 ? 60 : -40, f: 6 + r() * 4 }
    group.add(b)
    return b
  })
  tickers.push((t) => {
    for (const b of birds) {
      const d = b.userData
      const a = d.a + t * d.sp
      b.position.set(d.cx + Math.cos(a) * d.rad, d.y + Math.sin(t * 0.5 + d.a) * 2, d.cz + Math.sin(a) * d.rad)
      b.rotation.y = -a
      b.scale.y = 1
      b.rotation.z = Math.sin(t * d.f) * 0.5
    }
  })

  // delivery drones: small, slow, with a blinking light
  const droneMat = std('#f1e8da', 0.4)
  const blink = new THREE.MeshBasicMaterial({ color: '#ff6a45' })
  const drones = Array.from({ length: 3 }, (_, i) => {
    const g = new THREE.Group()
    g.add(box(0.5, 0.16, 0.5, droneMat, 0, 0, 0), box(1.3, 0.04, 0.08, dark, 0, 0.1, 0), box(0.08, 0.04, 1.3, dark, 0, 0.1, 0), box(0.3, 0.3, 0.3, std('#c9a45a', 0.7), 0, -0.26, 0))
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), blink)
    lamp.position.y = -0.08
    lamp.position.z = 0.28
    g.add(lamp)
    g.userData = { a: i * 2.1, rad: 60 + i * 28, y: 30 + i * 7, sp: 0.06 + i * 0.015, lamp }
    group.add(g)
    return g
  })
  tickers.push((t) => {
    for (const d of drones) {
      const a = d.userData.a + t * d.userData.sp
      d.position.set(Math.cos(a) * d.userData.rad, d.userData.y + Math.sin(t + d.userData.a) * 0.6, 20 + Math.sin(a) * d.userData.rad * 1.2)
      d.rotation.y = -a
      d.userData.lamp.visible = Math.sin(t * 5 + d.userData.a) > 0
    }
  })

  // rings of light set into the square around the fountain
  for (const rad of [6.5, 10, 14]) {
    const ringG = new THREE.Mesh(new THREE.RingGeometry(rad - 0.05, rad + 0.05, 96), stripMat)
    ringG.rotation.x = -Math.PI / 2
    ringG.position.set(-34, 0.05, 86)
    add(ringG, false)
  }

  // water through the town: two shallow canals between the rows of homes, planted along
  // both edges, with footbridges. The streets cross them on the level.
  const canal = (cx: number, z0: number, z1: number) => {
    const len = z1 - z0, mid = (z0 + z1) / 2
    const w = new THREE.Mesh(new THREE.PlaneGeometry(6.4, len), water)
    w.rotation.x = -Math.PI / 2
    w.position.set(cx, 0.07, mid)
    add(w, false)
    for (const sx of [-1, 1]) {
      add(box(0.5, 0.34, len, stone, cx + sx * 3.45, 0.17, mid))
      add(box(0.06, 0.04, len, stripMat, cx + sx * 3.18, 0.3, mid), false)
      for (let z = z0 + 1.5; z < z1 - 1; z += 2.6) if (r() > 0.35) green(cx + sx * (4.1 + r() * 0.5), 0.3 + r() * 0.15, z + r(), 0.4 + r() * 0.35)
    }
    add(box(7.4, 0.34, 0.5, stone, cx, 0.17, z0))
    add(box(7.4, 0.34, 0.5, stone, cx, 0.17, z1))
    for (let z = z0; z <= z1; z += 3) BLOCKERS.push([cx, z, 3.6])
    // a footbridge every so often: a shallow arch with glass sides
    for (let z = z0 + 14; z < z1 - 10; z += 34) {
      const b = new THREE.Group()
      for (const [dx, lift, tilt] of [[-3.3, 0.55, 0.2], [0, 0.88, 0], [3.3, 0.55, -0.2]] as [number, number, number][]) {
        const deck = box(3.5, 0.14, 2.2, stone, dx, lift, 0)
        deck.rotation.z = tilt
        const g1 = box(3.4, 0.9, 0.04, railGlass, dx, lift + 0.5, 1.05)
        const g2 = box(3.4, 0.9, 0.04, railGlass, dx, lift + 0.5, -1.05)
        g1.rotation.z = g2.rotation.z = tilt
        const l1 = box(3.4, 0.04, 0.05, stripMat, dx, lift + 0.09, 1.08)
        const l2 = box(3.4, 0.04, 0.05, stripMat, dx, lift + 0.09, -1.08)
        l1.rotation.z = l2.rotation.z = tilt
        b.add(deck, g1, g2, l1, l2)
      }
      b.position.set(cx, 0, z)
      add(b)
    }
  }
  canal(-68, -138, -30)
  canal(-68, -14, 46)
  canal(68, -138, -30)

  // everything planted on terraces, roofs and beds, as one mesh
  {
    const raw = new THREE.IcosahedronGeometry(1, 1)
    raw.deleteAttribute('uv')
    raw.deleteAttribute('normal')
    const potGeo = mergeVertices(raw)
    const p = potGeo.attributes.position
    const lr = tex.rng(19)
    for (let i = 0; i < p.count; i++) {
      const k2 = 0.9 + lr() * 0.2
      p.setXYZ(i, p.getX(i) * k2, p.getY(i) * k2, p.getZ(i) * k2)
    }
    potGeo.computeVertexNormals()
    const terrace = new THREE.InstancedMesh(potGeo, sway(std(0xffffff, 0.95), 0.006), greens.length)
    greens.forEach(([x, y, z, sz, tall], i) => {
      terrace.setMatrixAt(i, m4.compose(p3.set(x, y, z), q.setFromAxisAngle(UP, r() * 6), s3.set(sz * 1.25, sz * tall * 1.3, sz * 1.25)))
      const flower = r() > 0.94
      terrace.setColorAt(i, flower ? col.setHSL(r() > 0.5 ? 0.93 : 0.11, 0.55, 0.62) : col.setHSL(0.21 + r() * 0.11, 0.42 + r() * 0.1, 0.22 + r() * 0.13))
    })
    add(terrace, false)
  }

  bake()

  return {
    group,
    update(t, dt, dusk) {
      wind.value = t
      const lit = Math.max(0, (dusk - 0.35) / 0.65)
      for (const m of litMats) m.emissiveIntensity = lit * 1.25
      for (const m of signMats) m.emissiveIntensity = 0.55 + lit * 1.3
      for (const m of roadGlow) m.emissiveIntensity = 0.1 + lit * 1.6
      stripMat.emissiveIntensity = 0.2 + lit * 2.4
      tailMat.emissiveIntensity = 0.4 + lit * 1.6
      headMat.emissiveIntensity = lit * 2.2
      glowMat.opacity = lit * 0.85
      lightMat.emissiveIntensity = 0.3 + lit * 2
      for (const f of tickers) f(t, dt, dusk)
    },
  }
}
