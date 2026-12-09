/**
 * The living city: the free-flying camera, becoming an inhabitant and walking
 * as them, and what everyone else does meanwhile (walk, pause, chat in pairs,
 * look up when you come close, walk over to pick on you or to help).
 *
 * The guided story keeps its own staging; this takes over when the store's
 * `mode` is 'city'. Townspeople live their day in both modes.
 */
import * as THREE from 'three'
import { startLive } from '../ai/talk.ts'
import { INHABITANTS, ZONES, byId, placeName } from '../city/inhabitants.ts'
import { COURAGE, logEvent, restFeeling, tieBetween, travel } from '../city/society.ts'
import { cityDirector } from '../state/director.ts'
import { store } from '../state/store.ts'
import { CHAR_IDS } from '../story/characters.ts'
import type { CharId } from '../story/types.ts'
import { BLOCKERS } from './future.ts'
import { Person } from './person.ts'
import type { Feeling, Gesture, Motion } from './person.ts'

type BrainState = 'idle' | 'walk' | 'chat' | 'held' | 'approach' | 'summoned' | 'wait' | 'pester' | 'incident' | 'rescue'
/** One inhabitant picking on another in the street, with or without the visitor. */
interface Incident { b: string; t: string; start: number; on: number; ticks: number; ally: string | null; invited: boolean; declined: boolean; reached: Record<string, number> }
interface Brain {
  id: string
  state: BrainState
  until: number
  node: number
  partner?: string
  swapAt?: number
  /** Why they are walking up to the visitor. */
  purpose?: 'bully' | 'ask'
}
interface Node { x: number; z: number; zone: string; links: number[] }

const CELL = 0.5
const HALF = 280
const N = Math.round((HALF * 2) / CELL)
const WALK = 1.55
const RUN = 3.5
const FEELINGS = new Set(['neutral', 'happy', 'laugh', 'sad', 'hurt', 'anxious', 'angry', 'smug', 'guilty', 'surprised', 'caring', 'thinking', 'afraid', 'embarrassed', 'relieved', 'confident', 'uncomfortable'])
const GESTURES = new Set(['shrug', 'nod', 'shake', 'think', 'wave', 'laugh'])
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

export class Roam {
  readonly people = new Map<string, Person>()
  /** Where the action is, for the sun's shadow. */
  readonly focus = new THREE.Vector3()
  private brains = new Map<string, Brain>()
  private walkers: { p: Person; path: [number, number][]; leg: number; speed: number }[] = []
  private labels = new Map<string, HTMLButtonElement>()
  private grid: Uint8Array | null = null
  private nodes: Node[] = []
  private keys = new Set<string>()
  private active = false
  private time = 0

  // camera
  private flyPos = new THREE.Vector3(0, 12, -30)
  private yaw = 0
  private pitch = -0.25
  private flyVel = new THREE.Vector3()
  private orbitYaw = Math.PI
  private orbitPitch = 0.22
  private orbitDist = 3.8
  private wantOrbitYaw: number | null = null
  private drag: { x: number; y: number; moved: number } | null = null
  private ray = new THREE.Raycaster()
  private nextBully = Infinity
  private nextAsk = Infinity
  private nextIncident = Infinity
  private incident: Incident | null = null
  private cleanups: (() => void)[] = []
  private a = new THREE.Vector3()
  private b = new THREE.Vector3()
  private fwd = new THREE.Vector3()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler(0, 0, 0, 'YXZ')

  constructor(
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private canvas: HTMLCanvasElement,
    private labelLayer: HTMLElement,
    private cityGroup: THREE.Object3D,
    cast: Partial<Record<CharId, Person>>,
  ) {
    INHABITANTS.forEach((info, i) => {
      let p = cast[info.id as CharId]
      if (!p) {
        p = new Person(info.avatar, i * 2.3 + 0.7, info.id, info.scale)
        p.place(info.home[0], info.home[1], Math.random() * 6.28)
        scene.add(p.root)
      }
      this.people.set(info.id, p)
      this.brains.set(info.id, { id: info.id, state: 'idle', until: rnd(1, 6), node: -1 })
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'tag city-tag'
      b.dataset.person = info.id
      b.innerHTML = `<span class="tag-name">${info.name}</span><span class="tag-role">${info.role}</span>`
      b.setAttribute('aria-label', `${info.name}, ${info.role}`)
      b.style.display = 'none'
      b.addEventListener('click', () => this.clicked(info.id))
      labelLayer.appendChild(b)
      this.labels.set(info.id, b)
    })
    // passers-by who are not part of any conversation: they keep the streets busy
    const paths: [[number, number][], number, string][] = [
      [[[6.4, -120], [6.4, -30]], 1.25, 'Female_Adult_01'],
      [[[-6.4, 40], [-6.4, -118]], 1.15, 'Male_Adult_14'],
      [[[-6.4, 118], [-6.4, 60]], 1.3, 'Female_Adult_15'],
      [[[-12, 66], [-50, 69], [-54, 104], [-14, 108]], 1.2, 'Male_Adult_12'],
      [[[18, 70], [18, 122]], 1.2, 'Female_Adult_08'],
      [[[12.5, 21.5], [28, 21.5], [29, 40.5], [12.5, 40.5]], 1.3, 'Male_Child_01'],
    ]
    paths.forEach(([path, speed, avatar], i) => {
      const p = new Person(avatar, 40 + i * 3.1, null, 0.96 + (i % 3) * 0.03)
      p.place(path[0][0], path[0][1], 0)
      scene.add(p.root)
      this.walkers.push({ p, path, leg: 0, speed })
    })
    this.wire()
    const moods: Record<string, number> = {}
    for (const p of INHABITANTS) moods[p.id] = p.mood
    store.set({ moods })
  }

  /* ---------------------------------------------------------------- input */

  private wire() {
    const on = (t: Window | HTMLElement, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(type, fn as EventListener, opts)
      this.cleanups.push(() => t.removeEventListener(type, fn as EventListener, opts))
    }
    on(window, 'keydown', (e: KeyboardEvent) => {
      if (!this.active || e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      const s = store.get()
      if (['w', 'a', 's', 'd', 'q', 'e', 'Shift', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) {
        if (k.startsWith('Arrow') || k === ' ') e.preventDefault()
        this.keys.add(k)
      }
      if (s.live || s.panel || s.help) return
      if ((k === 'e' || k === 'Enter') && s.cam === 'walk' && s.near && el.tagName !== 'BUTTON') startLive(s.near, 'approach')
      if (k === 'Enter' && s.cam === 'fly' && s.selected && el.tagName !== 'BUTTON') cityDirector.become(s.selected)
      if (k === 'f' && s.cam === 'walk') cityDirector.become(null)
    })
    on(window, 'keyup', (e: KeyboardEvent) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)
    })
    on(window, 'blur', () => this.keys.clear())
    on(this.canvas, 'pointerdown', (e: PointerEvent) => {
      if (!this.active) return
      this.drag = { x: e.clientX, y: e.clientY, moved: 0 }
      this.canvas.setPointerCapture?.(e.pointerId)
    })
    on(this.canvas, 'pointermove', (e: PointerEvent) => {
      if (!this.active || !this.drag) return
      const dx = e.clientX - this.drag.x
      const dy = e.clientY - this.drag.y
      this.drag.x = e.clientX
      this.drag.y = e.clientY
      this.drag.moved += Math.abs(dx) + Math.abs(dy)
      if (store.get().cam === 'fly') {
        this.yaw -= dx * 0.004
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.004, -1.4, 1.2)
      } else {
        this.orbitYaw -= dx * 0.005
        this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.004, -0.25, 1.2)
        this.wantOrbitYaw = null
      }
    })
    on(this.canvas, 'pointerup', (e: PointerEvent) => {
      if (!this.active || !this.drag) return
      const wasClick = this.drag.moved < 6
      this.drag = null
      if (!wasClick || store.get().live) return
      const r = this.canvas.getBoundingClientRect()
      this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera)
      const hits = this.ray.intersectObjects([...this.people.values()].map((p) => p.hit!), false)
      const id = hits.length ? (hits[0].object.userData.figure as Person).name : null
      if (id) this.clicked(id)
      else if (store.get().cam === 'fly') store.set({ selected: null })
    })

    cityDirector.enter = (on_) => this.enter(on_)
    cityDirector.become = (id) => this.become(id)
    cityDirector.express = (id, emotion, gesture) => {
      const p = this.people.get(id === 'me' ? store.get().me ?? '' : id)
      if (!p) return
      if (FEELINGS.has(emotion)) p.set(emotion as Feeling)
      if (gesture && GESTURES.has(gesture)) p.gestureNow(gesture as Gesture)
    }
    cityDirector.speak = (id) => {
      const s = store.get()
      const ids = s.live ? [...s.live.ids, s.me ?? ''] : []
      const who = id === 'me' ? s.me : id
      for (const [pid, p] of this.people) {
        p.speaking = pid === who
        if (ids.includes(pid) && pid !== s.me) p.set(undefined, pid === who ? 'talk' : 'listen')
      }
    }
    cityDirector.engage = (ids) => {
      const s = store.get()
      for (const br of this.brains.values()) {
        if (ids?.includes(br.id)) {
          const p = this.people.get(br.id)!
          const mine = this.me()
          if (br.state !== 'summoned') {
            // someone who belongs to this conversation but has wandered off comes back to it
            br.state = mine && p.position.distanceTo(mine.position) > 7 ? 'summoned' : 'held'
            br.until = this.time + 12
          }
          if (br.state === 'held') p.stop()
        } else if (br.state === 'held' || br.state === 'summoned' || (!ids && (br.state === 'approach' || br.state === 'wait'))) {
          br.state = 'idle'
          br.until = this.time + rnd(2, 5)
          const p = this.people.get(br.id)!
          p.speaking = false
          p.anim = 'idle'
          this.restMood(br.id)
        }
      }
      if (ids && this.incident && ids.includes(this.incident.t)) this.incident = null
      const me = s.me ? this.people.get(s.me) : null
      if (ids && me && ids[0]) {
        const other = this.people.get(ids[0])!
        me.stop()
        me.turnTo(other.position.x, other.position.z)
        // frame both: the camera goes behind the visitor's shoulder
        this.wantOrbitYaw = Math.atan2(me.position.x - other.position.x, me.position.z - other.position.z) + 0.55
      }
      if (!ids) {
        if (me) { me.speaking = false; me.set('neutral', 'idle') }
        this.nextBully = this.time + rnd(50, 80)
        this.nextAsk = Math.max(this.nextAsk === Infinity ? 0 : this.nextAsk, this.time + rnd(70, 100))
        this.nextIncident = Math.max(this.nextIncident === Infinity ? 0 : this.nextIncident, this.time + rnd(45, 70))
      }
    }
    cityDirector.doing = (id) => {
      const p = this.people.get(id)
      const br = this.brains.get(id)
      if (!p || !br) return 'in town'
      const place = placeName(p.position.x, p.position.z)
      const other = br.partner ? byId(br.partner)?.name : null
      if (this.incident?.t === id) return `being picked on by ${byId(this.incident.b).name} in ${place}, in front of people`
      if (this.incident?.b === id) return `picking on ${byId(this.incident.t).name} in ${place}`
      if (br.state === 'chat' && other) return `talking with ${other} in ${place}`
      if (p.walking) return `walking alone through ${place}`
      if (p.anim === 'phone') return `standing alone in ${place}, looking at their phone`
      return `standing in ${place}`
    }
    cityDirector.apart = (a, b) => {
      const pa = this.people.get(a), pb = this.people.get(b)
      return pa && pb ? pa.position.distanceTo(pb.position) : Infinity
    }
    cityDirector.ally = (victim, exclude, turns) => {
      const id = this.pickAlly(victim, exclude, turns, 16)
      if (!id) return null
      const br = this.brains.get(id)!
      br.state = 'summoned'
      br.until = this.time + 12
      return id
    }
    cityDirector.goTalk = (ids, kind) => {
      const me = this.me()
      const o = this.people.get(ids[0])
      if (!me || !o || store.get().live) return
      if (me.position.distanceTo(o.position) < 3.2) return startLive(ids, kind)
      this.goTo = ids[0]
      this.goIds = ids
      this.goKind = kind
      this.goUntil = this.time + 30
      store.set({ notice: `Walking over to ${byId(ids[0]).name}… (move to cancel)`, invite: null })
    }
    cityDirector.decline = () => {
      const s = store.get()
      const inv = s.invite
      if (!inv) return
      store.set({ invite: null })
      if (inv.kind === 'witness' && this.incident && s.me) {
        this.incident.declined = true
        logEvent({ kind: 'ignored', who: [this.incident.t], text: `${byId(s.me).name} saw ${byId(this.incident.b).name} picking on ${byId(this.incident.t).name} and walked past.` })
      }
      if (inv.kind === 'asked') {
        const br = this.brains.get(inv.ids[0])
        if (br?.state === 'wait') { br.state = 'idle'; br.until = this.time + 1 }
        this.nextAsk = this.time + rnd(80, 110)
      }
    }
    cityDirector.summon = (exclude, prefer) => {
      const me = this.me()
      if (!me) return null
      let best: string | null = null
      let bd = 45
      if (prefer && !exclude.includes(prefer) && prefer !== store.get().me && this.people.get(prefer)!.position.distanceTo(me.position) < 60) { best = prefer; bd = 0 }
      for (const [id, p] of this.people) {
        if (exclude.includes(id) || id === store.get().me || byId(id).bullies) continue
        const d = p.position.distanceTo(me.position)
        if (d < bd) { bd = d; best = id }
      }
      if (best) {
        const br = this.brains.get(best)!
        br.state = 'summoned'
        br.until = this.time + 14
      }
      return best
    }
    cityDirector.nearby = (exclude) => {
      const me = this.me()
      if (!me) return []
      return [...this.people.entries()]
        .filter(([id]) => !exclude.includes(id) && id !== store.get().me)
        .map(([id, p]) => [id, p.position.distanceTo(me.position)] as [string, number])
        .filter(([, d]) => d < 40)
        .sort((x, y) => x[1] - y[1])
        .slice(0, 3)
        .map(([id]) => byId(id).name)
    }
    cityDirector.where = () => {
      const me = this.me()
      return me ? placeName(me.position.x, me.position.z) : 'the town'
    }
    cityDirector.lookAt = (id) => {
      const p = this.people.get(id)
      if (!p) return
      const dir = this.a.set(Math.sin(this.yaw), 0, Math.cos(this.yaw))
      this.flyPos.set(p.position.x - dir.x * 5, 2.6, p.position.z - dir.z * 5)
      this.pitch = -0.18
      this.flyVel.set(0, 0, 0)
    }
  }

  /** The person the visitor clicked on while walking: their character goes there and starts talking. */
  private goTo: string | null = null
  private goUntil = 0
  private goIds: string[] | null = null
  private goKind: 'approach' | 'asked' | 'witness' = 'approach'

  private clicked(id: string) {
    const s = store.get()
    if (s.live) return
    if (s.cam === 'fly') store.set({ selected: id })
    else if (id !== s.me) {
      const me = this.me()!
      const p = this.people.get(id)!
      if (me.position.distanceTo(p.position) < 3.2) startLive(id, 'approach')
      else {
        // the visitor chose this person: walk their character over, then start the talk
        this.goTo = id
        this.goIds = null
        this.goKind = 'approach'
        this.goUntil = this.time + 14
        store.set({ notice: `Walking over to ${byId(id).name}… (move to cancel)` })
      }
    }
  }

  private me() {
    const id = store.get().me
    return id ? this.people.get(id) ?? null : null
  }

  private restMood(id: string) {
    const m = store.get().moods[id] ?? 60
    this.people.get(id)!.set(restFeeling(m) as Feeling)
  }

  /* ------------------------------------------------------- entering, roles */

  private enter(on_: boolean) {
    this.active = on_
    this.keys.clear()
    if (!on_) {
      for (const el of this.labels.values()) el.style.display = 'none'
      for (const id of CHAR_IDS) this.brains.get(id)!.state = 'idle'
      store.set({ mode: 'tour', me: null, selected: null, near: null, cam: 'fly' })
      return
    }
    if (!this.grid) this.buildGrid()
    // start from wherever the camera is, so there is no cut
    this.flyPos.copy(this.camera.position)
    this.e.setFromQuaternion(this.camera.quaternion)
    this.yaw = this.e.y + Math.PI
    this.pitch = this.e.x
    if (this.flyPos.y > 60) { this.flyPos.set(-14, 16, -22); this.yaw = 0.75; this.pitch = -0.32 }
    for (const info of INHABITANTS) {
      const p = this.people.get(info.id)!
      if (CHAR_IDS.includes(info.id as CharId)) p.place(info.home[0], info.home[1], Math.random() * 6.28)
      p.anim = 'idle'
      this.restMood(info.id)
      this.brains.get(info.id)!.until = this.time + rnd(1, 7)
    }
    store.set({ mode: 'city', cam: 'fly', me: null, selected: null, near: null, scene: null, panel: null })
  }

  private become(id: string | null) {
    const s = store.get()
    if (s.live) return
    const prev = this.me()
    if (prev) {
      prev.drive.set(0, 0)
      const br = this.brains.get(s.me!)!
      br.state = 'idle'
      br.until = this.time + 3
    }
    if (!id) {
      this.flyPos.copy(this.camera.position)
      this.e.setFromQuaternion(this.camera.quaternion)
      this.yaw = this.e.y + Math.PI
      this.pitch = this.e.x
      store.set({ me: null, cam: 'fly', near: null, selected: s.me, invite: null })
      this.nextBully = this.nextAsk = this.nextIncident = Infinity
      this.endIncident(null)
      return
    }
    const p = this.people.get(id)!
    p.stop()
    p.set('neutral', 'idle')
    p.speaking = false
    this.brains.get(id)!.state = 'held'
    this.orbitYaw = p.heading + Math.PI
    this.orbitPitch = 0.22
    this.wantOrbitYaw = null
    this.nextBully = this.time + rnd(9, 15)
    const target = s.role === 'victim'
    this.nextAsk = this.time + (target ? rnd(75, 100) : rnd(28, 40))
    this.nextIncident = this.time + (target ? rnd(120, 150) : rnd(55, 75))
    store.set({ me: id, cam: 'walk', selected: null, near: null, notice: null })
  }

  /** The wheel: fly forwards and backwards, or move the follow camera closer. */
  zoom(amount: number) {
    if (store.get().cam === 'fly') {
      const dir = this.a.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch))
      this.flyVel.addScaledVector(dir, amount * 1400)
    } else this.orbitDist = THREE.MathUtils.clamp(this.orbitDist - amount * 60, 1.4, 9)
  }

  /* ------------------------------------------------------------ collision */

  private cell(x: number, z: number) {
    const i = Math.floor((x + HALF) / CELL)
    const j = Math.floor((z + HALF) / CELL)
    return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i
  }
  blocked(x: number, z: number) {
    if (!this.grid) return false
    const c = this.cell(x, z)
    return c < 0 || this.grid[c] === 1
  }
  private free(x: number, z: number, r = 0.28) {
    return !this.blocked(x + r, z) && !this.blocked(x - r, z) && !this.blocked(x, z + r) && !this.blocked(x, z - r)
  }
  private clear(ax: number, az: number, bx: number, bz: number) {
    const d = Math.hypot(bx - ax, bz - az)
    const n = Math.ceil(d / 0.4)
    for (let i = 1; i < n; i++) if (this.blocked(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false
    return true
  }

  /** Mark every half-metre cell that has something solid between knee and head height. */
  private buildGrid() {
    const grid = new Uint8Array(N * N)
    const mark = (x: number, z: number) => {
      const c = this.cell(x, z)
      if (c >= 0) grid[c] = 1
    }
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), M = new THREE.Matrix4()
    this.cityGroup.updateMatrixWorld(true)
    this.cityGroup.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || !mesh.geometry?.attributes.position || (o as THREE.SkinnedMesh).isSkinnedMesh) return
      const pos = mesh.geometry.attributes.position
      const inst = o as THREE.InstancedMesh
      if (inst.isInstancedMesh) {
        // trees and bushes: one trunk-sized blocker each
        mesh.geometry.computeBoundingBox()
        const bb = mesh.geometry.boundingBox!
        if (bb.min.y > 2.2) return
        for (let i = 0; i < inst.count; i++) {
          inst.getMatrixAt(i, M)
          M.premultiply(inst.matrixWorld)
          A.setFromMatrixPosition(M)
          for (let dx = -0.25; dx <= 0.25; dx += 0.25) for (let dz = -0.25; dz <= 0.25; dz += 0.25) mark(A.x + dx, A.z + dz)
        }
        return
      }
      const idx = mesh.geometry.index
      const tri = idx ? idx.count / 3 : pos.count / 3
      const w = mesh.matrixWorld
      for (let t = 0; t < tri; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2
        A.fromBufferAttribute(pos, i0).applyMatrix4(w)
        B.fromBufferAttribute(pos, i1).applyMatrix4(w)
        C.fromBufferAttribute(pos, i2).applyMatrix4(w)
        const lo = Math.min(A.y, B.y, C.y)
        const hi = Math.max(A.y, B.y, C.y)
        if (hi < 0.34 || lo > 2.1) continue
        const edge = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A))
        if (edge > 160) continue
        const n = Math.max(1, Math.ceil(edge / 0.3))
        for (let i = 0; i <= n; i++) {
          for (let j = 0; j <= n - i; j++) {
            const u = i / n, v = j / n, k = 1 - u - v
            const y = A.y * k + B.y * u + C.y * v
            if (y > 0.34 && y < 2.1) mark(A.x * k + B.x * u + C.x * v, A.z * k + B.z * u + C.z * v)
          }
        }
      }
    })
    // the 2050 street furniture is not part of the town's own geometry: mark it by hand
    for (const [x, z, rad] of BLOCKERS) for (let dx = -rad; dx <= rad; dx += 0.25) for (let dz = -rad; dz <= rad; dz += 0.25) mark(x + dx, z + dz)
    this.grid = grid
    // waypoints: nudge any that landed inside something, then link the ones that can see each other
    for (const [zone, pts] of Object.entries(ZONES)) {
      for (const [x0, z0] of pts) {
        let x = x0, z = z0
        for (let r = 0.5; r < 6 && !this.free(x, z, 0.4); r += 0.5) {
          for (let a = 0; a < 6.28; a += 0.5) {
            if (this.free(x0 + Math.cos(a) * r, z0 + Math.sin(a) * r, 0.4)) { x = x0 + Math.cos(a) * r; z = z0 + Math.sin(a) * r; break }
          }
        }
        this.nodes.push({ x, z, zone, links: [] })
      }
    }
    this.nodes.forEach((a, i) => this.nodes.forEach((b, j) => {
      if (i !== j && Math.hypot(a.x - b.x, a.z - b.z) < 75 && this.clear(a.x, a.z, b.x, b.z)) a.links.push(j)
    }))
  }

  /* -------------------------------------------------------------- brains */

  private think(br: Brain, dt: number) {
    const p = this.people.get(br.id)!
    const info = byId(br.id)
    const s = store.get()
    const me = this.me()
    const t = this.time
    if (br.id === s.me) return
    switch (br.state) {
      case 'held': {
        if (me) p.turnTo(me.position.x, me.position.z)
        return
      }
      case 'wait': {
        // they have asked for a moment of the visitor's time, and wait for the answer
        const inv = s.invite
        const mine = inv?.kind === 'asked' && inv.ids[0] === br.id
        if (me) p.turnTo(me.position.x, me.position.z)
        if (!me || !mine || t > br.until || p.position.distanceTo(me.position) > 9) {
          if (mine) store.set({ invite: null })
          br.state = 'idle'; br.until = t + 1
          this.nextAsk = t + rnd(80, 110)
        }
        return
      }
      case 'pester': {
        const o = br.partner ? this.people.get(br.partner) : null
        if (!o || !this.incident || t > br.until) { br.state = 'idle'; br.until = t + 2; p.stop(); if (this.incident?.b === br.id) this.endIncident(null); return }
        const d = p.position.distanceTo(o.position)
        if (d > 1.8) {
          const k = 1.3 / d
          p.walkTo(o.position.x + (p.position.x - o.position.x) * k, o.position.z + (p.position.z - o.position.z) * k, 0, 'idle', d > 9 ? 2.6 : 1.6)
        }
        return
      }
      case 'incident': {
        const inc = this.incident
        const o = inc ? this.people.get(inc.b === br.id ? inc.t : inc.b) : null
        if (!inc || !o) { br.state = 'idle'; br.until = t + 2; return }
        if (inc.on) p.turnTo(o.position.x, o.position.z)
        return
      }
      case 'rescue': {
        const o = br.partner ? this.people.get(br.partner) : null
        if (!o || !this.incident) { br.state = 'idle'; br.until = t + 2; return }
        const d = p.position.distanceTo(o.position)
        if (d > 2.2 && t < br.until) {
          const k = 1.5 / d
          p.walkTo(o.position.x + (p.position.x - o.position.x) * k, o.position.z + (p.position.z - o.position.z) * k, 0, 'idle', 2.8)
        } else this.endIncident(br.id)
        return
      }
      case 'approach': {
        const ask = br.purpose === 'ask'
        if (!me || s.live || (!ask && s.role !== 'victim')) { br.state = 'idle'; br.until = t + 2; p.stop(); return }
        const d = p.position.distanceTo(me.position)
        if (ask && d < 2.2) {
          p.stop()
          p.turnTo(me.position.x, me.position.z)
          p.gestureNow('wave')
          br.state = 'wait'
          br.until = t + 30
          store.set({ invite: { kind: 'asked', ids: [br.id], text: `${info.name} has walked up to you and wants to ask you something.` } })
        } else if (!ask && d < 1.9) {
          p.stop()
          p.turnTo(me.position.x, me.position.z)
          startLive(br.id, 'bullied')
        } else if (t > br.until) {
          br.state = 'idle'; br.until = t + 4; p.stop()
          if (ask) this.nextAsk = t + rnd(60, 90)
          else this.nextBully = t + rnd(25, 40)
        } else {
          const k = 1.3 / d
          p.walkTo(me.position.x + (p.position.x - me.position.x) * k, me.position.z + (p.position.z - me.position.z) * k, 0, 'idle', d > 9 ? 2.9 : 1.7)
        }
        return
      }
      case 'summoned': {
        if (!me || !s.live) { br.state = 'idle'; br.until = t + 2; return }
        const d = p.position.distanceTo(me.position)
        if (d < 2.4 || t > br.until) {
          if (d >= 2.4) p.place(me.position.x + 1.6, me.position.z + 0.8, 0)
          p.stop()
          p.turnTo(me.position.x, me.position.z)
          br.state = 'held'
        } else {
          const side = this.a.set(me.position.z - p.position.z, 0, -(me.position.x - p.position.x)).normalize()
          p.walkTo(me.position.x + side.x * 1.4, me.position.z + side.z * 1.4, 0, 'idle', 3)
        }
        return
      }
      case 'chat': {
        const other = br.partner ? this.people.get(br.partner) : null
        const ob = br.partner ? this.brains.get(br.partner) : null
        if (!other || !ob || ob.state !== 'chat' || t > br.until) {
          br.state = 'idle'; br.until = t + rnd(2, 6); p.anim = 'idle'; p.speaking = false
          return
        }
        p.turnTo(other.position.x, other.position.z)
        p.gazeAt = this.b.set(other.position.x, other.headHeight, other.position.z).clone()
        if (t > (br.swapAt ?? 0)) {
          const talking = p.anim !== 'talk'
          p.anim = talking ? 'talk' : 'listen'
          p.speaking = talking
          br.swapAt = t + rnd(2.5, 5)
          if (!talking && Math.random() < 0.3) p.gestureNow(Math.random() < 0.5 ? 'nod' : 'laugh')
        }
        return
      }
      case 'walk': {
        if (!p.walking) {
          br.state = 'idle'
          br.until = t + rnd(4, 13)
          const r = Math.random()
          p.anim = r < 0.22 ? 'phone' : 'idle'
        }
        return
      }
      default: {
        // someone comes close: look at them
        if (me && s.cam === 'walk') {
          const d = p.position.distanceTo(me.position)
          p.gazeAt = d < 4.5 ? this.b.set(me.position.x, me.headHeight, me.position.z).clone() : null
          if (d < 2.2 && !p.walking) p.turnTo(me.position.x, me.position.z)
        } else p.gazeAt = null
        if (t < br.until || !this.nodes.length) return
        // start a chat with someone standing nearby
        if (Math.random() < 0.35) {
          for (const ob of this.brains.values()) {
            if (ob === br || ob.state !== 'idle' || ob.id === s.me) continue
            const o = this.people.get(ob.id)!
            const d = o.position.distanceTo(p.position)
            if (d < 9) {
              const len = rnd(9, 18)
              br.state = ob.state = 'chat'
              br.partner = ob.id; ob.partner = br.id
              br.until = ob.until = t + len + 6
              br.swapAt = t + 5; ob.swapAt = t + 5.2
              if (d > 1.6) {
                const k = 1.2 / d
                p.walkTo(o.position.x + (p.position.x - o.position.x) * k, o.position.z + (p.position.z - o.position.z) * k, 0, 'listen', 1.3)
              }
              o.anim = 'talk'; o.speaking = true
              return
            }
          }
        }
        // otherwise walk somewhere that belongs to their day
        if (br.node < 0) {
          let bd = 1e9
          this.nodes.forEach((n, i) => { const d = Math.hypot(n.x - p.position.x, n.z - p.position.z); if (d < bd) { bd = d; br.node = i } })
        }
        const here = this.nodes[br.node]
        const liked = here.links.filter((i) => info.zones.includes(this.nodes[i].zone))
        const pool = liked.length && Math.random() < 0.85 ? liked : here.links
        if (!pool.length) { br.until = t + 5; return }
        const next = pool[Math.floor(Math.random() * pool.length)]
        const n = this.nodes[next]
        const direct = this.clear(p.position.x, p.position.z, n.x, n.z)
        const goal = direct ? n : here
        br.node = direct ? next : br.node
        const mood = s.moods[br.id] ?? 60
        p.walkTo(goal.x + rnd(-1, 1), goal.z + rnd(-1, 1), Math.random() * 6.28, 'idle', mood < 40 ? 0.95 : rnd(1.15, 1.45))
        br.state = 'walk'
        void dt
      }
    }
  }

  /* ------------------------------------------------- the town comes to you */

  /** Someone near `victim` who cares enough, and has seen enough, to step in. */
  private pickAlly(victim: string, exclude: string[], turns: number, range: number): string | null {
    const v = this.people.get(victim)
    if (!v) return null
    let best: string | null = null
    let bd = range
    for (const [id, p] of this.people) {
      const courage = COURAGE[id]
      const st = this.brains.get(id)!.state
      if (courage === undefined || id === victim || exclude.includes(id) || byId(id).bullies || !['idle', 'walk', 'chat'].includes(st)) continue
      const tie = tieBetween(id, victim)
      const close = tie && tie.kind !== 'conflict' && tie.kind !== 'group'
      const d = p.position.distanceTo(v.position)
      // a friend comes from further away and sooner than a stranger does
      if (turns < courage + (close ? 0 : 1) || d > (close ? range : range * 0.6)) continue
      const score = d - (close ? 6 : 0)
      if (score < bd) { bd = score; best = id }
    }
    return best
  }

  /** Put someone a short walk from a point, out of the way, if they are too far to get there in time. */
  private bringNear(p: Person, x: number, z: number, dist: number) {
    for (let a = 0; a < 16; a++) {
      const ang = this.orbitYaw + Math.PI + rnd(-1.2, 1.2)
      const px = x + Math.sin(ang) * dist, pz = z + Math.cos(ang) * dist
      if (this.free(px, pz, 0.5)) { p.place(px, pz, 0); return }
    }
  }

  /** An inhabitant walks up to the visitor because they need something. The visitor may say no. */
  private startAsk() {
    const me = this.me()
    const s = store.get()
    if (!me) return
    let pick: Brain | null = null
    let best = -1e9
    for (const br of this.brains.values()) {
      const info = byId(br.id)
      if (info.bullies || br.id === s.me || (br.state !== 'idle' && br.state !== 'walk')) continue
      const d = this.people.get(br.id)!.position.distanceTo(me.position)
      if (d > 70) continue
      // whoever remembers the visitor, or is having the hardest day, has the most reason to come
      const mood = s.moods[br.id] ?? info.mood
      // nobody asks a favour of the person who has just hurt them
      if (s.memories[br.id]?.length && mood < info.mood - 2) continue
      const score = (s.memories[br.id]?.length ? 30 : 0) + (70 - mood) - d * 0.3
      if (score > best) { best = score; pick = br }
    }
    if (!pick) { this.nextAsk = this.time + 20; return }
    const p = this.people.get(pick.id)!
    if (p.position.distanceTo(me.position) > 28) this.bringNear(p, me.position.x, me.position.z, 20)
    pick.state = 'approach'
    pick.purpose = 'ask'
    pick.until = this.time + 40
    this.nextAsk = Infinity
  }

  /** Someone starts picking on someone else, near enough for the visitor to notice. */
  private startIncident() {
    const me = this.me()
    const s = store.get()
    if (!me) return
    const free = (br: Brain) => br.id !== s.me && (br.state === 'idle' || br.state === 'walk')
    let target: Brain | null = null
    let td = 34
    for (const br of this.brains.values()) {
      if (!free(br) || byId(br.id).bullies || (COURAGE[br.id] ?? 9) <= 1) continue
      const d = this.people.get(br.id)!.position.distanceTo(me.position)
      if (d < td && d > 5) { td = d; target = br }
    }
    if (!target) { this.nextIncident = this.time + 15; return }
    const tp = this.people.get(target.id)!
    let bully: Brain | null = null
    let bs = 1e9
    for (const br of this.brains.values()) {
      if (!free(br) || !byId(br.id).bullies) continue
      const score = this.people.get(br.id)!.position.distanceTo(tp.position) - (tieBetween(br.id, target.id)?.kind === 'conflict' ? 60 : 0)
      if (score < bs) { bs = score; bully = br }
    }
    if (!bully) { this.nextIncident = this.time + 15; return }
    const bp = this.people.get(bully.id)!
    if (bp.position.distanceTo(tp.position) > 22) this.bringNear(bp, tp.position.x, tp.position.z, 12)
    tp.stop()
    target.state = 'incident'
    bully.state = 'pester'
    bully.partner = target.id
    bully.until = this.time + 35
    bp.set('smug')
    this.incident = { b: bully.id, t: target.id, start: this.time, on: 0, ticks: 0, ally: null, invited: false, declined: false, reached: {} }
    this.nextIncident = Infinity
  }

  private incidentTick() {
    const inc = this.incident!
    const s = store.get()
    const t = this.time
    const b = this.people.get(inc.b)!
    const v = this.people.get(inc.t)!
    const bb = this.brains.get(inc.b)!
    const me = this.me()
    const bName = byId(inc.b).name, vName = byId(inc.t).name
    if (!inc.on) {
      if (b.position.distanceTo(v.position) < 2) {
        inc.on = t
        b.stop()
        bb.state = 'incident'
        b.set('smug', 'talk'); b.speaking = true
        v.set('anxious', 'listen')
      }
      return
    }
    // it wears the target down for as long as it goes on
    const ticks = Math.min(4, Math.floor((t - inc.on) / 5))
    if (ticks > inc.ticks) {
      inc.ticks = ticks
      const m = Math.max(0, (s.moods[inc.t] ?? 60) - 2)
      store.set({ moods: { ...s.moods, [inc.t]: m } })
      v.set(ticks > 1 ? 'hurt' : 'anxious')
      if (ticks === 2) b.gestureNow('laugh')
      // and it does not stay with them: friends who are near enough to see it feel it too
      if (ticks === 2 || ticks === 4) {
        const rip = travel(inc.t, -4, [inc.b, s.me ?? ''], 45)
        for (const r of rip) inc.reached[r.id] = (inc.reached[r.id] ?? 0) + r.delta
      }
    }
    // the visitor is near enough to see it: they may step in, or walk past
    if (me && !inc.invited && !s.invite && !s.live && me.position.distanceTo(v.position) < 24) {
      inc.invited = true
      store.set({ invite: { kind: 'witness', ids: [inc.b, inc.t], text: `${bName} is picking on ${vName} a few steps from you.` } })
    }
    // while the visitor is on their way over, it is theirs to deal with
    if (this.goTo === inc.b) return
    // someone who cares about them notices, if such a person is around
    if (!inc.ally && t - inc.on > 9) {
      const ally = this.pickAlly(inc.t, [inc.b, s.me ?? ''], 2, 34)
      if (ally) {
        inc.ally = ally
        const br = this.brains.get(ally)!
        br.state = 'rescue'
        br.partner = inc.t
        br.until = t + 22
      }
    }
    if (!inc.ally && t - inc.on > 26) this.endIncident(null)
  }

  /** The incident is over: because someone stepped in (`ally`), or because the bully got bored. */
  private endIncident(ally: string | null) {
    const inc = this.incident
    if (!inc) return
    this.incident = null
    const s = store.get()
    const t = this.time
    const b = this.people.get(inc.b)!
    const v = this.people.get(inc.t)!
    const bb = this.brains.get(inc.b)!
    const vb = this.brains.get(inc.t)!
    if (s.invite?.kind === 'witness') store.set({ invite: null })
    b.speaking = false
    bb.state = 'idle'; bb.until = t + 0.5; bb.node = -1
    b.anim = 'idle'
    if (inc.on && ally) {
      const m = Math.min(100, (store.get().moods[inc.t] ?? 60) + 3)
      store.set({ moods: { ...store.get().moods, [inc.t]: m } })
      logEvent({ kind: 'help', who: [inc.t, ally, inc.b], text: `${byId(ally).name} stepped in when ${byId(inc.b).name} was picking on ${byId(inc.t).name}.` })
      // the relief travels the same way the hurt did
      const warm = travel(inc.t, 6, [inc.b, ally, s.me ?? ''], 45)
      for (const r of warm) logEvent({ kind: 'spread', who: [inc.t, r.id], text: `${r.name} saw ${byId(ally).name} step in for ${byId(inc.t).name} and feels better too (+${r.delta}).` })
      b.set('embarrassed')
      v.set('relieved', 'listen')
      const ab = this.brains.get(ally)!
      const a = this.people.get(ally)!
      a.stop()
      a.set('caring', 'talk'); a.speaking = true
      ab.state = vb.state = 'chat'
      ab.partner = inc.t; vb.partner = ally
      ab.until = vb.until = t + 12
      ab.swapAt = t + 4; vb.swapAt = t + 4.2
    } else {
      if (inc.on) logEvent({ kind: 'harm', who: [inc.t, inc.b], text: `${byId(inc.b).name} picked on ${byId(inc.t).name} in ${placeName(v.position.x, v.position.z).split(',')[0]}. Nobody stepped in.` })
      for (const [id, d] of Object.entries(inc.reached)) logEvent({ kind: 'spread', who: [inc.t, id], text: `${byId(id).name} saw it happen to ${byId(inc.t).name} and feels it too (${d}).` })
      vb.state = 'idle'; vb.until = t + rnd(4, 8)
      v.anim = 'idle'
      if (inc.ally) { const ab = this.brains.get(inc.ally)!; if (ab.state === 'rescue') { ab.state = 'idle'; ab.until = t + 2 } }
      this.restMood(inc.t)
    }
    this.nextIncident = t + rnd(80, 120)
  }

  /* ---------------------------------------------------------------- frame */

  /** Advance everyone. `activeCamera` is true when the city owns the camera. */
  update(dt: number, raw: number, t: number, camP: THREE.Vector3) {
    this.time = t
    const s = store.get()
    const city = this.active
    for (const info of INHABITANTS) {
      const isStory = CHAR_IDS.includes(info.id as CharId)
      if (isStory && !city) continue
      this.think(this.brains.get(info.id)!, dt)
    }
    for (const w of this.walkers) {
      if (!w.p.walking) {
        w.leg = (w.leg + 1) % w.path.length
        w.p.walkTo(w.path[w.leg][0], w.path[w.leg][1], 0, 'idle', w.speed)
      }
      const d = w.p.position.distanceTo(camP)
      w.p.root.visible = d < 170
      if (d < 170) w.p.update(dt, t, d < 45)
    }
    if (city) this.control(dt, raw)
    if (city && this.incident) this.incidentTick()
    for (const [id, p] of this.people) {
      const isStory = CHAR_IDS.includes(id as CharId)
      if (isStory && !city) continue // the guided story updates its own cast
      const d = p.position.distanceTo(camP)
      p.root.visible = d < 200
      p.ringAllowed = city
      p.highlighted = city && (s.selected === id || (s.near === id && !s.live))
      if (d < 200) p.update(dt, t, d < 50)
    }
    if (city) this.placeLabels()
  }

  private control(dt: number, raw: number) {
    const s = store.get()
    const k = this.keys
    const fwd = (k.has('w') || k.has('ArrowUp') ? 1 : 0) - (k.has('s') || k.has('ArrowDown') ? 1 : 0)
    const side = (k.has('d') || k.has('ArrowRight') ? 1 : 0) - (k.has('a') || k.has('ArrowLeft') ? 1 : 0)
    const me = this.me()
    const wantPos = this.a
    const wantLook = this.b

    if (s.cam === 'walk' && me) {
      // walking over to someone the visitor clicked; any movement key takes over again
      let ax = 0
      let az = 0
      if (this.goTo && (fwd || side || s.live || this.time > this.goUntil || !this.people.has(this.goTo))) this.goTo = null
      if (this.goTo) {
        const o = this.people.get(this.goTo)!
        const ox = o.position.x - me.position.x, oz = o.position.z - me.position.z
        const d = Math.hypot(ox, oz)
        if (d < 2.1) {
          const id = this.goTo
          this.goTo = null
          startLive(this.goIds ?? id, this.goKind)
        } else { ax = ox / d; az = oz / d }
      }
      // move the body relative to where the camera looks
      if (!store.get().live && !s.paused && (fwd || side || ax || az)) {
        const yaw = this.orbitYaw + Math.PI
        const dx = ax || az ? ax : Math.sin(yaw) * fwd - Math.cos(yaw) * side
        const dz = ax || az ? az : Math.cos(yaw) * fwd + Math.sin(yaw) * side
        const len = Math.hypot(dx, dz)
        // someone hurrying over to step in runs
        const sp = k.has('Shift') || ((ax || az) && this.goKind === 'witness') ? RUN : WALK
        let vx = (dx / len) * sp
        let vz = (dz / len) * sp
        const px = me.position.x, pz = me.position.z
        const step = Math.max(dt, 0.016)
        if (!this.free(px + vx * step, pz + vz * step)) {
          if (this.free(px + vx * step, pz)) vz = 0
          else if (this.free(px, pz + vz * step)) vx = 0
          else vx = vz = 0
        }
        // people do not walk through each other
        for (const [id, o] of this.people) {
          if (id === s.me) continue
          const ox = o.position.x - (px + vx * step), oz = o.position.z - (pz + vz * step)
          if (ox * ox + oz * oz < 0.36 && ox * vx + oz * vz > 0) { vx = vz = 0; break }
        }
        me.drive.set(vx, vz)
      } else me.drive.set(0, 0)

      if (this.wantOrbitYaw !== null) {
        let d = this.wantOrbitYaw - this.orbitYaw
        d = Math.atan2(Math.sin(d), Math.cos(d))
        this.orbitYaw += d * Math.min(1, raw * 3)
        if (Math.abs(d) < 0.02) this.wantOrbitYaw = null
      }
      const head = me.headHeight
      const dist = s.live ? Math.min(this.orbitDist, 3.2) : this.orbitDist
      wantLook.set(me.position.x, head - 0.1, me.position.z)
      if (s.live) {
        const o = this.people.get(s.live.ids[0])
        if (o) wantLook.lerp(this.focus.set(o.position.x, o.headHeight - 0.15, o.position.z), 0.6)
      }
      const cp = Math.cos(this.orbitPitch)
      wantPos.set(me.position.x + Math.sin(this.orbitYaw) * cp * dist, head + 0.25 + Math.sin(this.orbitPitch) * dist, me.position.z + Math.cos(this.orbitYaw) * cp * dist)
      // keep the camera out of walls: pull it in until the line to the head is clear
      for (let i = 0; i < 6 && this.blocked(wantPos.x, wantPos.z) && wantPos.y < 4; i++) wantPos.lerp(wantLook, 0.22)
      this.focus.copy(me.position)

      // who is close enough to talk to
      let near: string | null = null
      let bd = 2.7
      for (const [id, p] of this.people) {
        if (id === s.me) continue
        const d = p.position.distanceTo(me.position)
        if (d < bd) { bd = d; near = id }
      }
      if (near !== s.near && !s.live) store.set({ near })

      // when playing the target, someone eventually walks over
      if (s.role === 'victim' && !s.live && this.time > this.nextBully) {
        let pick: Brain | null = null
        let pd = 90
        for (const br of this.brains.values()) {
          if (!byId(br.id).bullies || br.id === s.me || (br.state !== 'idle' && br.state !== 'walk')) continue
          const d = this.people.get(br.id)!.position.distanceTo(me.position)
          if (d < pd) { pd = d; pick = br }
        }
        if (pick) {
          pick.state = 'approach'
          pick.purpose = 'bully'
          pick.until = this.time + 40
          const p = this.people.get(pick.id)!
          p.set('smug')
          // if they are far, bring them to the edge of view rather than making the visitor wait a minute
          if (pd > 28) {
            for (let a = 0; a < 12; a++) {
              const ang = this.orbitYaw + Math.PI + rnd(-0.9, 0.9)
              const x = me.position.x + Math.sin(ang) * 20, z = me.position.z + Math.cos(ang) * 20
              if (this.free(x, z, 0.5)) { p.place(x, z, 0); break }
            }
          }
          this.nextBully = Infinity
        } else this.nextBully = this.time + 8
      }
      // one thing at a time: nobody else walks up while something is already asking for attention
      const quiet = !s.live && !s.invite && !this.incident && !this.goTo && ![...this.brains.values()].some((b) => b.state === 'approach')
      if (quiet && this.time > this.nextAsk) this.startAsk()
      else if (quiet && this.time > this.nextIncident) this.startIncident()
    } else {
      // flying: accelerate towards the keys, glide to a stop
      const sp = (k.has('Shift') ? 34 : 13) * (1 + Math.max(0, this.flyPos.y - 10) * 0.03)
      const cp = Math.cos(this.pitch)
      const f = this.fwd.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp)
      const want = wantPos.set(0, 0, 0).addScaledVector(f, fwd * sp)
      want.x += -Math.cos(this.yaw) * side * sp
      want.z += Math.sin(this.yaw) * side * sp
      want.y += ((k.has('e') || k.has(' ') ? 1 : 0) - (k.has('q') ? 1 : 0)) * sp * 0.7
      this.flyVel.lerp(want, 1 - Math.exp(-raw * 4))
      this.flyPos.addScaledVector(this.flyVel, raw)
      this.flyPos.x = THREE.MathUtils.clamp(this.flyPos.x, -260, 260)
      this.flyPos.z = THREE.MathUtils.clamp(this.flyPos.z, -260, 260)
      this.flyPos.y = THREE.MathUtils.clamp(this.flyPos.y, 1.5, 180)
      // do not fly through walls at street level
      if (this.flyPos.y < 2.1 && this.blocked(this.flyPos.x, this.flyPos.z)) {
        this.flyPos.addScaledVector(this.flyVel, -raw)
        this.flyVel.multiplyScalar(-0.2)
      }
      wantPos.copy(this.flyPos)
      wantLook.copy(this.flyPos).add(f)
      this.focus.copy(this.flyPos).addScaledVector(f, Math.min(30, this.flyPos.y * 2 + 6)).setY(0)
    }

    // one smoothed camera for both modes, so switching is a glide, not a cut
    const ease = 1 - Math.exp(-raw * (s.cam === 'fly' ? 14 : 7))
    this.camera.position.lerp(wantPos, ease)
    const m = new THREE.Matrix4().lookAt(this.camera.position, wantLook, THREE.Object3D.DEFAULT_UP)
    this.q.setFromRotationMatrix(m)
    this.camera.quaternion.slerp(this.q, ease)
  }

  private placeLabels() {
    const s = store.get()
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    const far = s.cam === 'fly' ? 70 : 22
    for (const [id, el] of this.labels) {
      const p = this.people.get(id)!
      const v = this.a.set(p.position.x, p.headHeight + 0.4, p.position.z)
      const d = v.distanceTo(this.camera.position)
      v.project(this.camera)
      const inTalk = !!s.live
      const show = id !== s.me && d < far && v.z < 1 && Math.abs(v.x) < 0.97 && v.y > -0.8 && v.y < 0.9 && (!inTalk || s.live!.ids.includes(id)) && !s.panel
      if (!show) { if (el.style.display !== 'none') el.style.display = 'none'; continue }
      el.style.display = ''
      el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`
      el.classList.toggle('is-hover', s.selected === id || s.near === id)
      el.classList.toggle('is-far', d > 26)
    }
  }

  /** For the automated tests. */
  debug() {
    const s = store.get()
    return {
      active: this.active,
      incident: this.incident,
      goTo: this.goTo,
      nodes: this.nodes.length,
      links: this.nodes.reduce((n, x) => n + x.links.length, 0),
      fly: this.flyPos.toArray(),
      people: Object.fromEntries([...this.people].map(([id, p]) => {
        const v = new THREE.Vector3(p.position.x, p.headHeight * 0.6, p.position.z).project(this.camera)
        return [id, { x: p.position.x, z: p.position.z, anim: p.anim as Motion, emo: p.emo, state: this.brains.get(id)!.state, walking: p.walking, d: s.me && this.me() ? p.position.distanceTo(this.me()!.position) : null, screen: [((v.x + 1) / 2) * this.canvas.clientWidth, ((1 - v.y) / 2) * this.canvas.clientHeight, v.z] }]
      })),
    }
  }

  /** Tests only: start the walk-over without waiting. */
  triggerBully() { this.nextBully = 0 }
  triggerAsk() { this.nextAsk = 0 }
  triggerIncident() { this.nextIncident = 0; this.nextAsk = Math.max(this.nextAsk, this.time + 60) }
  /** Tests only: nothing walks up to the visitor until asked for. */
  calm() { this.nextBully = this.nextAsk = this.nextIncident = Infinity }

  dispose() {
    this.cleanups.forEach((f) => f())
    this.labels.forEach((el) => el.remove())
  }
}
