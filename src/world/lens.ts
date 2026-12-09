/**
 * What 2050 adds on top of the living town, drawn in 3D:
 *
 * - the Empathy Lens: each person's feeling as light around them, the ties
 *   between people as threads of light, and their private thoughts;
 * - the companion, a small hovering observer;
 * - the town's empathy meter, a hologram over the fountain;
 * - a possible future version of a person, as a hologram.
 *
 * Everything shown is read from the simulation's real state (the feeling on a
 * person's face, their wellbeing, the ties in society.ts, the event log).
 * Nothing here decides anything.
 */
import * as THREE from 'three'
import { wonder } from '../ai/talk.ts'
import { byId } from '../city/inhabitants.ts'
import { BONDS, meter } from '../city/society.ts'
import type { BondKind } from '../city/society.ts'
import type { State } from '../state/store.ts'
import { Person } from './person.ts'
import * as tex from './textures.ts'

/** How each feeling looks through the lens: colour, strength, and how unsteady the light is. */
export const AURA: Record<string, { c: string; a: number; flick: number; word: string }> = {
  neutral: { c: '#5fb4ff', a: 0.5, flick: 0, word: 'calm' },
  thinking: { c: '#5fb4ff', a: 0.5, flick: 0, word: 'calm' },
  happy: { c: '#ffc84a', a: 0.7, flick: 0, word: 'happy' },
  laugh: { c: '#ffc84a', a: 0.75, flick: 0, word: 'happy' },
  relieved: { c: '#ffd98a', a: 0.6, flick: 0, word: 'relieved' },
  caring: { c: '#ffd98a', a: 0.65, flick: 0, word: 'caring' },
  sad: { c: '#7d90b0', a: 0.36, flick: 0, word: 'sad' },
  hurt: { c: '#7d90b0', a: 0.4, flick: 0.15, word: 'hurt' },
  guilty: { c: '#8a8fb0', a: 0.36, flick: 0.1, word: 'guilty' },
  embarrassed: { c: '#a895b8', a: 0.4, flick: 0.2, word: 'embarrassed' },
  afraid: { c: '#e8f0ff', a: 0.5, flick: 1, word: 'afraid' },
  anxious: { c: '#dbe6ff', a: 0.45, flick: 0.7, word: 'anxious' },
  uncomfortable: { c: '#dbe6ff', a: 0.42, flick: 0.45, word: 'uneasy' },
  surprised: { c: '#e8f0ff', a: 0.55, flick: 0.3, word: 'surprised' },
  angry: { c: '#ff3a2e', a: 0.85, flick: 0.25, word: 'angry' },
  smug: { c: '#ff8a3d', a: 0.6, flick: 0, word: 'smug' },
  confident: { c: '#fff4cf', a: 0.9, flick: 0, word: 'confident' },
}
export const BOND_COLOR: Record<BondKind, string> = { friend: '#ffd36b', family: '#ff9ecb', support: '#6fe3c4', group: '#b9a2ff', conflict: '#ff5a4d' }

const BEADS = 22
const EXTRA = 4
const FOUNTAIN = new THREE.Vector3(-34, 0, 86)

interface Glow { sprite: THREE.Sprite; ring: THREE.Mesh; broken: THREE.Mesh; color: THREE.Color; alpha: number }

/** A feeling on its way to a friend: red for hurt, gold for warmth. */
export const WAVE_HURT = '#ff4f66'
export const WAVE_WARM = '#ffcc55'
const WAVE_PTS = 28
const WAVE_TRAVEL = 2.2
const WAVE_LIFE = 7

export class Lens {
  readonly group = new THREE.Group()
  private glows = new Map<string, Glow>()
  private beads: THREE.Points
  private beadPos: Float32Array
  private beadCol: Float32Array
  private thoughts = new Map<string, HTMLDivElement>()
  private waves: { n: number; from: string; to: string; delta: number; at: number; line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>; dots: THREE.Sprite[]; flash: THREE.Sprite; tag: HTMLDivElement; arrived: boolean }[] = []
  private seenWave = 0
  private seenEvent = 0
  private drone = new THREE.Group()
  private droneGlow: THREE.Sprite
  private droneRing: THREE.Mesh
  private coachSeen = 0
  private coachFlash = 0
  private meterGroup = new THREE.Group()
  private column: THREE.Mesh
  private rings: THREE.Mesh[] = []
  private board: THREE.Sprite
  private boardCanvas = document.createElement('canvas')
  private boardKey = ''
  private shown = 50
  private ghost: { id: string; person: Person } | null = null
  private ghostMat = new THREE.MeshBasicMaterial({ color: '#8fe6ff', transparent: true, opacity: 0.5, depthWrite: false })
  private a = new THREE.Vector3()
  private b = new THREE.Vector3()
  private c = new THREE.Vector3()
  private d = new THREE.Vector3()
  private col = new THREE.Color()

  constructor(
    scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private canvas: HTMLCanvasElement,
    private labelLayer: HTMLElement,
    private people: Map<string, Person>,
  ) {
    const soft = tex.glow('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)')
    const ringGeo = new THREE.RingGeometry(0.46, 0.6, 40)
    // a ring in pieces, for someone in distress
    const brokenGeo = new THREE.RingGeometry(0.46, 0.6, 40, 1, 0, Math.PI * 2)
    {
      const idx: number[] = []
      const src = brokenGeo.index!
      for (let i = 0; i < src.count; i += 6) if (Math.floor(i / 6) % 5 < 3) for (let k = 0; k < 6; k++) idx.push(src.getX(i + k))
      brokenGeo.setIndex(idx)
    }
    for (const [id, p] of people) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, depthWrite: false, transparent: true, opacity: 0, fog: false }))
      sprite.scale.set(2.3, 3.2, 1)
      const mk = (geo: THREE.BufferGeometry) => {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }))
        m.rotation.x = -Math.PI / 2
        m.position.y = 0.05
        return m
      }
      const ring = mk(ringGeo)
      const broken = mk(brokenGeo)
      const g = new THREE.Group()
      g.add(sprite, ring, broken)
      this.group.add(g)
      g.visible = false
      this.glows.set(id, { sprite, ring, broken, color: new THREE.Color(AURA.neutral.c), alpha: 0 })
    }
    const n = (BONDS.length + EXTRA) * BEADS
    this.beadPos = new Float32Array(n * 3).fill(-999)
    this.beadCol = new Float32Array(n * 3)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(this.beadPos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(this.beadCol, 3))
    this.beads = new THREE.Points(geo, new THREE.PointsMaterial({ map: soft, size: 0.42, sizeAttenuation: true, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    this.beads.frustumCulled = false
    this.beads.visible = false
    this.group.add(this.beads)

    // the companion: a small white body, a ring that turns, a soft light
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshStandardMaterial({ color: '#f4f7f8', roughness: 0.25, metalness: 0.2 }))
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshBasicMaterial({ color: '#8fe9ff' }))
    eye.position.z = 0.075
    this.droneRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 8, 40), new THREE.MeshBasicMaterial({ color: '#8fe9ff', transparent: true, opacity: 0.8 }))
    this.droneGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: '#8fe9ff', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35, fog: false }))
    this.droneGlow.scale.setScalar(0.7)
    this.drone.add(body, eye, this.droneRing, this.droneGlow)
    this.drone.visible = false
    this.group.add(this.drone)

    // the town's empathy meter: a column of light over the fountain
    this.column = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 40, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    )
    this.meterGroup.add(this.column)
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(1.5 + i * 0.5, 0.025, 6, 64), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.7, depthWrite: false, fog: false }))
      r.rotation.x = Math.PI / 2
      this.rings.push(r)
      this.meterGroup.add(r)
    }
    this.boardCanvas.width = 512
    this.boardCanvas.height = 256
    const boardTex = new THREE.CanvasTexture(this.boardCanvas)
    boardTex.colorSpace = THREE.SRGBColorSpace
    this.board = new THREE.Sprite(new THREE.SpriteMaterial({ map: boardTex, transparent: true, depthWrite: false, fog: false }))
    this.board.scale.set(7, 3.5, 1)
    this.meterGroup.add(this.board)
    this.meterGroup.position.copy(FOUNTAIN)
    this.meterGroup.visible = false
    this.group.add(this.meterGroup)
    scene.add(this.group)
  }

  private arc(out: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, u: number, lift: number) {
    out.lerpVectors(a, b, u)
    out.y += Math.sin(u * Math.PI) * lift
    return out
  }

  private thought(id: string) {
    let el = this.thoughts.get(id)
    if (!el) {
      el = document.createElement('div')
      el.className = 'thought'
      el.style.display = 'none'
      this.labelLayer.appendChild(el)
      this.thoughts.set(id, el)
    }
    return el
  }

  update(t: number, raw: number, s: State, city: boolean) {
    const on = city && s.lens
    const cam = this.camera.position
    const now = Date.now()
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight

    /* feelings as light */
    for (const [id, p] of this.people) {
      const g = this.glows.get(id)!
      const holder = g.sprite.parent!
      const d = p.position.distanceTo(cam)
      const show = on && d < 120 && p.root.visible
      // the band on their wrist always carries the colour of what they feel; the lens only makes it visible from afar
      p.bandMat.emissive.lerp(this.col.set((AURA[p.emo] ?? AURA.neutral).c), Math.min(1, raw * 3))
      if (holder.visible !== show) holder.visible = show
      const el = this.thoughts.get(id)
      if (!show) { if (el && el.style.display !== 'none') el.style.display = 'none'; continue }
      holder.position.set(p.position.x, 0, p.position.z)
      const away = this.a.set(p.position.x - cam.x, 0, p.position.z - cam.z).normalize()
      g.sprite.position.set(away.x * 0.55, p.look.height * 0.56, away.z * 0.55)
      const look = AURA[p.emo] ?? AURA.neutral
      const mood = s.moods[id] ?? 60
      const distress = mood < 35
      g.color.lerp(this.col.set(look.c), Math.min(1, raw * 3))
      // an unsteady feeling flickers; distress fades in and out, in pieces
      let k = 1
      if (look.flick) k *= 1 - look.flick * 0.55 * (0.5 + 0.5 * Math.sin(t * 17 + p.seed) * Math.sin(t * 7.3 + p.seed * 2))
      if (distress) k *= 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.1 + p.seed)) * (Math.sin(t * 23 + p.seed) > -0.4 ? 1 : 0.2)
      const want = look.a * k * (distress ? 0.75 : 1)
      g.alpha += (want - g.alpha) * Math.min(1, raw * 10)
      const sm = g.sprite.material
      sm.color.copy(g.color)
      sm.opacity = Math.min(0.9, g.alpha * 1.05)
      const steady = 1 + (look.flick ? 0 : Math.sin(t * 1.6 + p.seed) * 0.04)
      g.sprite.scale.set(2.3 * steady, 3.2 * steady, 1)
      g.ring.visible = !distress
      g.broken.visible = distress
      for (const r of [g.ring, g.broken]) {
        const m = r.material as THREE.MeshBasicMaterial
        m.color.copy(g.color)
        m.opacity = Math.min(1, g.alpha * 1.5)
      }
      g.broken.rotation.z = t * 0.6
      const sc = 1 + (mood - 50) / 160
      g.ring.scale.setScalar(sc)
      g.broken.scale.setScalar(sc)

      /* what they are thinking */
      const th = s.thoughts[id]
      const inTalk = !!s.live?.ids.includes(id)
      const asked = id === s.selected || id === s.near
      const fresh = th && (inTalk || asked || now - th.at < 40000)
      const pending = s.wondering === id
      if ((!fresh && !pending) || id === s.me || d > 34 || (s.live && !inTalk) || s.townPanel) { if (el && el.style.display !== 'none') el.style.display = 'none'; continue }
      const v = this.a.set(p.position.x, p.headHeight + 0.82, p.position.z).project(this.camera)
      if (v.z > 1 || Math.abs(v.x) > 0.98 || v.y > 0.92 || v.y < -0.7) { if (el && el.style.display !== 'none') el.style.display = 'none'; continue }
      const node = el ?? this.thought(id)
      const text = fresh ? th.text : '…'
      if (node.dataset.text !== text) { node.dataset.text = text; node.textContent = text }
      node.style.display = ''
      node.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`
    }
    if (!on) for (const el of this.thoughts.values()) if (el.style.display !== 'none') el.style.display = 'none'

    // outside a conversation, looking at someone through the lens asks what they are thinking
    if (on && !s.live) {
      const who = s.cam === 'fly' ? s.selected : s.near
      if (who && who !== s.me) void wonder(who)
    }

    /* ties between people */
    this.beads.visible = on
    if (on) {
      let line = 0
      const put = (pa: Person, pb: Person, color: string, strength: number, speed: number, jitter: number) => {
        const A = this.a.set(pa.position.x, pa.look.height * 0.62, pa.position.z)
        const B = this.b.set(pb.position.x, pb.look.height * 0.62, pb.position.z)
        const dist = A.distanceTo(B)
        const lift = Math.min(7, 0.4 + dist * 0.12)
        this.col.set(color)
        const base = line * BEADS * 3
        const flow = (t * speed) % 1
        for (let i = 0; i < BEADS; i++) {
          const u = (i + flow) / BEADS
          const p = this.arc(this.c, A, B, u, lift)
          const o = base + i * 3
          this.beadPos[o] = p.x + (jitter ? Math.sin(t * 31 + i * 7) * jitter : 0)
          this.beadPos[o + 1] = p.y + (jitter ? Math.cos(t * 27 + i * 5) * jitter : 0)
          this.beadPos[o + 2] = p.z
          // brighter in the middle of the thread, and for a closer tie
          const k = (0.25 + 0.75 * strength) * (0.35 + 0.65 * Math.sin(u * Math.PI))
          this.beadCol[o] = this.col.r * k
          this.beadCol[o + 1] = this.col.g * k
          this.beadCol[o + 2] = this.col.b * k
        }
        line++
      }
      for (const bond of BONDS) {
        const pa = this.people.get(bond.a)
        const pb = this.people.get(bond.b)
        if (!pa || !pb) continue
        const dist = pa.position.distanceTo(pb.position)
        if (dist > 90 || (pa.position.distanceTo(cam) > 130 && pb.position.distanceTo(cam) > 130)) continue
        put(pa, pb, BOND_COLOR[bond.kind], bond.strength, bond.kind === 'conflict' ? 0.25 : 0.12, bond.kind === 'conflict' ? 0.05 : 0)
      }
      // the conversation itself: a thread from the visitor to each person, in the colour of what they feel
      const me = s.me ? this.people.get(s.me) : null
      if (s.live && me) {
        for (const id of s.live.ids.slice(0, EXTRA)) {
          const o = this.people.get(id)
          if (o) put(me, o, (AURA[o.emo] ?? AURA.neutral).c, 1, 0.5, AURA[o.emo]?.flick ? 0.03 : 0)
        }
      }
      for (let i = line * BEADS * 3; i < this.beadPos.length; i += 3) this.beadPos[i + 1] = -999
      this.beads.geometry.attributes.position.needsUpdate = true
      this.beads.geometry.attributes.color.needsUpdate = true
    }

    /* a feeling that travels: a thin line runs from the person it started with to each friend it
       reaches, points of light move along it, and the friend's light flares when it arrives.
       Red for hurt, gold for warmth. Shown with or without the lens: it is a consequence, not a reading. */
    for (const wv of s.waves) {
      if (wv.n <= this.seenWave) continue
      this.seenWave = wv.n
      if (!city || !this.people.get(wv.from) || !this.people.get(wv.to)) continue
      const color = wv.delta < 0 ? WAVE_HURT : WAVE_WARM
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WAVE_PTS * 3), 3))
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, fog: false }))
      line.frustumCulled = false
      const mk = (size: number) => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.droneGlow.material.map, color, depthWrite: false, transparent: true, opacity: 0, fog: false }))
        sp.scale.setScalar(size)
        this.group.add(sp)
        return sp
      }
      const dots = [0, 1, 2, 3].map(() => mk(0.55))
      const flash = mk(1)
      const tag = document.createElement('div')
      tag.className = `wave-tag ${wv.delta < 0 ? 'hurt' : 'warm'}`
      tag.textContent = `${wv.delta < 0 ? 'feels the hurt too' : 'feels the warmth too'} ${wv.delta > 0 ? '+' : '−'}${Math.abs(wv.delta)}`
      tag.style.display = 'none'
      this.labelLayer.appendChild(tag)
      this.group.add(line)
      this.waves.push({ ...wv, at: t, line, dots, flash, tag, arrived: false })
    }
    this.waves = this.waves.filter((wv) => {
      const age = t - wv.at
      const pa = this.people.get(wv.from)
      const pb = this.people.get(wv.to)
      if (age >= WAVE_LIFE || !pa || !pb || !city) {
        this.group.remove(wv.line, wv.flash, ...wv.dots)
        wv.line.geometry.dispose(); wv.line.material.dispose()
        for (const sp of [wv.flash, ...wv.dots]) sp.material.dispose()
        wv.tag.remove()
        return false
      }
      const A = this.a.set(pa.position.x, pa.look.height * 0.62, pa.position.z)
      const B = this.b.set(pb.position.x, pb.look.height * 0.62, pb.position.z)
      const lift = Math.min(7, 0.4 + A.distanceTo(B) * 0.12)
      const pos = wv.line.geometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < WAVE_PTS; i++) {
        const p = this.arc(this.c, A, B, i / (WAVE_PTS - 1), lift)
        pos.setXYZ(i, p.x, p.y, p.z)
      }
      pos.needsUpdate = true
      // the line draws itself out towards the friend, stays, then fades
      wv.line.geometry.setDrawRange(0, Math.max(2, Math.ceil(WAVE_PTS * Math.min(1, age / 1.1))))
      wv.line.material.opacity = 0.85 * Math.min(1, age / 0.3) * Math.min(1, (WAVE_LIFE - age) / 1.4)
      wv.dots.forEach((sp, i) => {
        const u = (age - 0.25 - i * 0.42) / WAVE_TRAVEL
        sp.visible = u > 0 && u < 1
        if (!sp.visible) return
        this.arc(sp.position, A, B, u, lift)
        sp.material.opacity = 0.95 * Math.sin(u * Math.PI) ** 0.5
        sp.scale.setScalar(i === 0 ? 0.75 : 0.5)
      })
      // it arrives: the friend's light flares in that colour, and a word says what happened
      const since = age - (0.25 + WAVE_TRAVEL)
      if (since > 0 && !wv.arrived) wv.arrived = true
      wv.flash.visible = since > 0 && since < 1.6
      if (wv.flash.visible) {
        wv.flash.position.set(pb.position.x, pb.look.height * 0.62, pb.position.z)
        wv.flash.scale.setScalar(1.2 + since * 2.6)
        wv.flash.material.opacity = 0.8 * (1 - since / 1.6)
      }
      const v = this.c.set(pb.position.x, pb.headHeight + 0.78, pb.position.z).project(this.camera)
      const showTag = since > -0.2 && age < WAVE_LIFE - 0.4 && v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.95 && pb.position.distanceTo(cam) < 90 && !s.townPanel
      wv.tag.style.display = showTag ? '' : 'none'
      if (showTag) wv.tag.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`
      return true
    })

    /* the companion */
    const me = s.me ? this.people.get(s.me) : null
    this.drone.visible = city && s.companion
    if (this.drone.visible) {
      const right = this.a.set(1, 0, 0).applyQuaternion(this.camera.quaternion)
      const want = this.b
      if (me && s.cam === 'walk') {
        const o = s.live ? this.people.get(s.live.ids[0]) : null
        // keep to the side of the screen the other person is not on
        let side = 1
        if (o) {
          const ox = this.c.copy(o.position).project(this.camera).x
          const mx = this.d.copy(me.position).project(this.camera).x
          side = ox > mx ? -1 : 1
        }
        want.set(me.position.x + right.x * 0.9 * side, me.headHeight + 0.3, me.position.z + right.z * 0.9 * side)
      }
      else {
        const fwd = this.c.set(0, 0, -1).applyQuaternion(this.camera.quaternion)
        want.copy(cam).addScaledVector(fwd, 3.2).addScaledVector(right, 1.75)
        want.y -= 0.85
      }
      want.y += Math.sin(t * 1.7) * 0.04
      if (this.drone.position.distanceTo(want) > 12) this.drone.position.copy(want)
      else this.drone.position.lerp(want, Math.min(1, raw * 5))
      this.drone.lookAt(cam)
      this.droneRing.rotation.x = Math.PI / 2 + Math.sin(t * 0.9) * 0.5
      this.droneRing.rotation.y = t * 1.3
      const n = s.coach?.n ?? 0
      if (n !== this.coachSeen) { this.coachSeen = n; this.coachFlash = t }
      const flash = Math.max(0, 1 - (t - this.coachFlash) / 2.5)
      this.droneGlow.material.opacity = 0.3 + flash * 0.6
      this.droneGlow.scale.setScalar(0.7 + flash * 0.6)
    }

    /* the town's empathy meter */
    this.meterGroup.visible = city
    if (city) {
      const m = meter(s)
      this.shown += (m.value - this.shown) * Math.min(1, raw * 1.5)
      const v = this.shown / 100
      // from a low red through amber to a warm gold-green
      this.col.setHSL(0.02 + v * 0.3, 0.75, 0.56)
      const near = cam.distanceTo(this.a.copy(FOUNTAIN).setY(2)) < 26
      const height = 3 + v * 11
      this.column.scale.set(1.15, height, 1.15)
      this.column.position.y = 2.6 + height / 2
      const cm = this.column.material as THREE.MeshBasicMaterial
      cm.color.copy(this.col)
      cm.opacity = 0.26 + Math.sin(t * 1.2) * 0.04
      this.rings.forEach((r, i) => {
        r.position.y = 2.6 + (((t * (0.35 + v * 0.5) + i / 3) % 1) * height)
        const rm = r.material as THREE.MeshBasicMaterial
        rm.color.copy(this.col)
        rm.opacity = 0.95 * Math.sin((((t * (0.35 + v * 0.5) + i / 3) % 1)) * Math.PI)
        r.scale.setScalar(0.8)
      })
      this.board.position.y = 4.4 + height
      const key = `${Math.round(this.shown)}|${m.kind}|${m.harm}|${m.wellbeing}|${near}`
      if (key !== this.boardKey) {
        this.boardKey = key
        const g = this.boardCanvas.getContext('2d')!
        g.clearRect(0, 0, 512, 256)
        g.fillStyle = 'rgba(10, 22, 30, 0.72)'
        g.beginPath()
        g.roundRect(26, 8, 460, 232, 28)
        g.fill()
        g.textAlign = 'center'
        g.fillStyle = 'rgba(255,255,255,0.86)'
        g.font = '600 26px system-ui, sans-serif'
        g.fillText('TOWN EMPATHY', 256, 46)
        g.fillStyle = `#${this.col.getHexString()}`
        g.font = '700 118px system-ui, sans-serif'
        g.fillText(String(Math.round(this.shown)), 256, 160)
        g.fillStyle = 'rgba(255,255,255,0.86)'
        g.font = '500 24px system-ui, sans-serif'
        // the building answers a visitor who comes close: it shows what the number is made of
        g.fillText(near ? `wellbeing ${m.wellbeing} · kind acts ${m.kind} · harm ${m.harm}` : 'from what people do here today', 256, 212)
        ;(this.board.material.map as THREE.CanvasTexture).needsUpdate = true
      }
    }

    /* a possible future, as a hologram beside the person */
    const want = city && s.future ? s.future.id : null
    if ((this.ghost?.id ?? null) !== want) {
      if (this.ghost) { this.group.remove(this.ghost.person.root); this.ghost = null }
      const src = want ? this.people.get(want) : null
      if (want && src) {
        const info = byId(want)
        const person = new Person(info.avatar, src.seed + 5, null, info.scale * 1.03)
        person.hologram(this.ghostMat)
        // beside the person, on the side where the visitor's own character is not standing
        const right = this.a.set(1, 0, 0).applyQuaternion(this.camera.quaternion).setY(0).normalize()
        const mine = s.me ? this.people.get(s.me) : null
        if (mine && (mine.position.x - src.position.x) * right.x + (mine.position.z - src.position.z) * right.z > 0) right.multiplyScalar(-1)
        person.place(src.position.x + right.x * 1.3, src.position.z + right.z * 1.3, 0)
        person.root.position.y = 0.12
        this.group.add(person.root)
        this.ghost = { id: want, person }
      }
    }
    if (this.ghost) {
      const g = this.ghost.person
      g.turnTo(cam.x, cam.z)
      g.anim = s.future?.text ? 'talk' : 'idle'
      g.speaking = !!s.future?.text
      g.update(raw, t, true)
      g.root.position.y = 0.12 + Math.sin(t * 1.4) * 0.03
      this.ghostMat.opacity = 0.46 + Math.sin(t * 9) * 0.04 + Math.sin(t * 1.1) * 0.06
    }
  }

  /** For the automated tests: what the lens is showing right now. */
  debug() {
    const out: Record<string, { color: string; alpha: number; visible: boolean; broken: boolean; thought: string | null }> = {}
    for (const [id, g] of this.glows) {
      const el = this.thoughts.get(id)
      out[id] = { color: `#${g.color.getHexString()}`, alpha: g.alpha, visible: g.sprite.parent!.visible, broken: g.broken.visible, thought: el && el.style.display !== 'none' ? el.textContent : null }
    }
    let beads = 0
    for (let i = 1; i < this.beadPos.length; i += 3) if (this.beadPos[i] > -900) beads++
    return { glows: out, threads: this.beads.visible ? beads / BEADS : 0, waves: this.waves.map((x) => ({ from: x.from, to: x.to, delta: x.delta, color: '#' + x.line.material.color.getHexString(), arrived: x.arrived })), drone: this.drone.visible, meter: Math.round(this.shown), meterVisible: this.meterGroup.visible, ghost: this.ghost?.id ?? null }
  }

  dispose() {
    this.thoughts.forEach((el) => el.remove())
  }
}
