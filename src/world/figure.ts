/**
 * A person: a jointed body, a painted face, and a small animation state machine.
 *
 * There are no animation files. Each state (idle, walk, talk, sit...) is a
 * function that returns joint angles for the current moment, and the body
 * eases from the pose it has to the pose it wants, so changes of state blend.
 */
import * as THREE from 'three'
import type { Look } from '../story/characters.ts'
import type { Anim, Emotion } from '../story/types.ts'
import { paintFace } from './face.ts'

/** Joint angles in radians. "Forward" is positive for limbs. */
interface Pose {
  drop: number // pelvis lowered (sitting, kneeling)
  bob: number
  lean: number // spine forward
  twist: number
  headP: number // head down
  headY: number
  headR: number
  lsx: number; lsz: number; le: number // left shoulder forward, left shoulder out, left elbow bend
  rsx: number; rsz: number; re: number
  lh: number; lk: number // left hip forward, left knee bend
  rh: number; rk: number
}

const REST: Pose = { drop: 0, bob: 0, lean: 0, twist: 0, headP: 0, headY: 0, headR: 0, lsx: 0, lsz: 0.07, le: 0.12, rsx: 0, rsz: 0.07, re: 0.12, lh: 0, lk: 0, rh: 0, rk: 0 }
const KEYS = Object.keys(REST) as (keyof Pose)[]

type PoseFn = (t: number, f: Figure) => Partial<Pose>

const sin = Math.sin
const SIT: Partial<Pose> = { drop: 0.3, lh: 1.5, rh: 1.5, lk: 1.5, rk: 1.5 }

const STATES: Record<Anim, PoseFn> = {
  idle: (t, f) => ({
    bob: sin(t * 1.5 + f.seed) * 0.006,
    lean: sin(t * 0.5 + f.seed) * 0.02,
    twist: sin(t * 0.31 + f.seed * 2) * 0.06,
    headY: sin(t * 0.37 + f.seed * 3) * 0.28,
    headP: sin(t * 0.23 + f.seed) * 0.05,
    lsx: sin(t * 0.8 + f.seed) * 0.04,
    rsx: -sin(t * 0.8 + f.seed) * 0.04,
    lh: 0.04, rh: -0.03, lk: 0.06,
  }),
  walk: (_t, f) => {
    const p = f.stride
    return {
      bob: Math.abs(Math.cos(p)) * 0.03,
      lean: 0.06,
      twist: sin(p) * 0.08,
      lh: sin(p) * 0.55, lk: Math.max(0, Math.cos(p)) * 0.85 + 0.05,
      rh: -sin(p) * 0.55, rk: Math.max(0, -Math.cos(p)) * 0.85 + 0.05,
      lsx: -sin(p) * 0.5, le: 0.35,
      rsx: sin(p) * 0.5, re: 0.35,
    }
  },
  talk: (t, f) => ({
    bob: sin(t * 2 + f.seed) * 0.006,
    lean: 0.05 + sin(t * 1.1) * 0.03,
    headP: sin(t * 2.6 + f.seed) * 0.06,
    headR: sin(t * 1.3) * 0.06,
    rsx: 0.45 + sin(t * 2.1 + f.seed) * 0.18, rsz: 0.25 + sin(t * 1.4) * 0.12, re: 1.25 + sin(t * 2.7) * 0.3,
    lsx: 0.25 + sin(t * 1.7 + 2) * 0.12, lsz: 0.16, le: 0.9 + sin(t * 2.2 + 1) * 0.25,
  }),
  listen: (t, f) => ({
    bob: sin(t * 1.4 + f.seed) * 0.005,
    headP: 0.04 + Math.max(0, sin(t * 0.9 + f.seed)) * 0.07,
    headR: 0.09,
    lean: 0.03,
    lsx: 0.05, rsx: 0.05, le: 0.2, re: 0.2,
  }),
  phone: (t, f) => ({
    bob: sin(t * 1.4 + f.seed) * 0.005,
    headP: 0.42, lean: 0.07,
    rsx: 0.55, rsz: -0.12, re: 1.85 + sin(t * 3) * 0.03,
    lsx: 0.1, le: 0.3, lh: 0.05,
  }),
  sad: (t, f) => ({
    bob: sin(t * 0.9 + f.seed) * 0.004,
    lean: 0.2, headP: 0.5, headY: sin(t * 0.3) * 0.08,
    lsx: 0.1, lsz: -0.02, le: 0.35, rsx: 0.1, rsz: -0.02, re: 0.35,
    twist: sin(t * 0.4) * 0.03,
  }),
  laugh: (t) => ({
    bob: Math.abs(sin(t * 9)) * 0.022,
    lean: -0.08 + sin(t * 1.3) * 0.08, headP: -0.2 + sin(t * 9) * 0.05,
    lsx: 0.35, lsz: -0.25, le: 1.6,
    rsx: 0.2 + sin(t * 9) * 0.05, re: 0.5,
  }),
  sit: (t, f) => ({ ...SIT, lean: 0.06, headY: sin(t * 0.3 + f.seed) * 0.2, lsx: 0.55, le: 0.75, rsx: 0.55, re: 0.75, bob: sin(t * 1.4) * 0.004 }),
  sitSad: (t) => ({ ...SIT, lean: 0.42, headP: 0.5, lsx: 0.75, lsz: -0.3, le: 1.55, rsx: 0.75, rsz: -0.3, re: 1.55, bob: sin(t * 0.8) * 0.004, lh: 1.42, rh: 1.42 }),
  sitPhone: (t) => ({ ...SIT, lean: 0.24, headP: 0.48, rsx: 0.8, rsz: -0.15, re: 1.55 + sin(t * 3) * 0.02, lsx: 0.6, le: 0.8, bob: sin(t * 1.2) * 0.004 }),
  crossed: (t, f) => ({ lsx: 0.4, lsz: -0.5, le: 1.85, rsx: 0.4, rsz: -0.5, re: 1.85, lean: -0.03, headY: sin(t * 0.35 + f.seed) * 0.22, bob: sin(t * 1.4) * 0.005, lh: 0.06, rh: -0.05 }),
  kneel: (t) => ({ drop: 0.42, lh: 1.55, lk: 1.62, rh: 0.05, rk: 1.6, lean: 0.5, headP: 0.3, lsx: 1.0 + sin(t * 1.6) * 0.1, le: 0.5, rsx: 0.85 - sin(t * 1.6) * 0.1, re: 0.6 }),
  wave: (t) => ({ rsz: 2.5, rsx: 0.1, re: 0.5 + sin(t * 7) * 0.4, headR: -0.08, bob: sin(t * 2) * 0.006 }),
  point: (t) => ({ rsx: 1.35, re: 0.08, lean: 0.04, bob: Math.abs(sin(t * 8)) * 0.015, headP: -0.08, lsx: 0.2, le: 1.2, lsz: -0.2 }),
  carry: (t, f) => ({ lsx: 0.5, le: 1.35, lsz: 0.05, rsx: 0.5, re: 1.35, rsz: 0.05, bob: sin(t * 1.5 + f.seed) * 0.005, headY: sin(t * 0.4 + f.seed) * 0.18, lean: -0.02 }),
}

const SEATED: Anim[] = ['sit', 'sitSad', 'sitPhone']
const PHONE: Anim[] = ['phone', 'sitPhone']

const skinMatCache = new Map<string, THREE.MeshStandardMaterial>()
const mat = (color: string, roughness = 0.8) => {
  const key = color + roughness
  let m = skinMatCache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness })
    skinMatCache.set(key, m)
  }
  return m
}

const GEO = {
  head: new THREE.SphereGeometry(0.15, 36, 28),
  cap: new THREE.SphereGeometry(0.158, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
  ball: new THREE.SphereGeometry(1, 16, 12),
  chest: new THREE.CapsuleGeometry(0.155, 0.27, 6, 16),
  upper: new THREE.CapsuleGeometry(0.052, 0.2, 4, 10),
  fore: new THREE.CapsuleGeometry(0.044, 0.19, 4, 10),
  thigh: new THREE.CapsuleGeometry(0.078, 0.27, 4, 10),
  shin: new THREE.CapsuleGeometry(0.06, 0.27, 4, 10),
  shoe: new THREE.BoxGeometry(0.1, 0.075, 0.24),
  box: new THREE.BoxGeometry(1, 1, 1),
  skirt: new THREE.CylinderGeometry(0.16, 0.27, 0.36, 16, 1, true),
  ring: new THREE.RingGeometry(0.42, 0.52, 40),
  lens: new THREE.TorusGeometry(0.04, 0.006, 6, 20),
  hit: new THREE.CylinderGeometry(0.42, 0.42, 1.85, 8),
}

const tmp = new THREE.Vector3()

export class Figure {
  readonly root = new THREE.Group()
  readonly look: Look
  readonly seed: number
  /** Named characters are clickable; background people are not. */
  readonly name: string | null
  anim: Anim = 'idle'
  emo: Emotion = 'neutral'
  speaking = false
  /** Distance walked, in stride phase: drives the walk cycle. */
  stride = 0
  /** A point the head turns towards, or null to look around freely. */
  gazeAt: THREE.Vector3 | null = null
  highlighted = false
  /** Hides the selection ring during cinematic shots. */
  ringAllowed = true

  private pose: Pose = { ...REST }
  private body = new THREE.Group()
  private pelvis = new THREE.Group()
  private spine = new THREE.Group()
  private head = new THREE.Group()
  private lArm = new THREE.Group(); private lElbow = new THREE.Group()
  private rArm = new THREE.Group(); private rElbow = new THREE.Group()
  private lLeg = new THREE.Group(); private lKnee = new THREE.Group()
  private rLeg = new THREE.Group(); private rKnee = new THREE.Group()
  private phone: THREE.Mesh
  private ring: THREE.Mesh
  private ctx: CanvasRenderingContext2D
  private faceTex: THREE.CanvasTexture
  private drawn = ''
  private blinkAt: number
  private scale: number

  // walking
  private target: THREE.Vector3 | null = null
  private afterWalk: { anim: Anim; facing: number } | null = null
  private walkSpeed = 1.4
  private facing = 0
  /** Talking while seated: the arms gesture but the body stays on the seat. */
  private gesture = false

  constructor(look: Look, seed: number, name: string | null = null, detail = 1) {
    this.look = look
    this.seed = seed
    this.name = name
    this.blinkAt = 1 + (seed % 5)
    this.scale = look.height / 1.7
    const adult = look.height >= 1.69 && !!look.lanyard
    const skin = mat(look.skin, 0.75)
    const top = mat(look.top, 0.85)
    const bottom = mat(look.bottom, 0.85)
    const shoes = mat(look.shoes, 0.7)
    const hair = mat(look.hair, 0.9)
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(g, m)
      o.position.set(x, y, z)
      o.castShadow = true
      return o
    }

    // face
    const canvas = document.createElement('canvas')
    canvas.width = detail > 0 ? 1024 : 512
    canvas.height = canvas.width / 2
    this.ctx = canvas.getContext('2d')!
    this.faceTex = new THREE.CanvasTexture(canvas)
    this.faceTex.colorSpace = THREE.SRGBColorSpace
    this.faceTex.anisotropy = 4
    const headMesh = mesh(GEO.head, new THREE.MeshStandardMaterial({ map: this.faceTex, roughness: 0.7 }))
    headMesh.scale.set(1, 1.1, 1.02)
    this.head.add(headMesh)
    const nose = mesh(GEO.ball, skin, 0, -0.012, 0.15)
    nose.scale.set(0.02, 0.022, 0.024)
    this.head.add(nose)
    for (const s of [-1, 1]) {
      const ear = mesh(GEO.ball, skin, s * 0.15, -0.01, -0.005)
      ear.scale.set(0.018, 0.034, 0.026)
      this.head.add(ear)
    }
    this.buildHair(hair, mesh)
    if (look.glasses) {
      const frame = mat('#2a2422', 0.4)
      for (const s of [-1, 1]) this.head.add(mesh(GEO.lens, frame, s * 0.052, 0.022, 0.146))
      const bridge = mesh(GEO.box, frame, 0, 0.024, 0.152)
      bridge.scale.set(0.03, 0.006, 0.006)
      this.head.add(bridge)
    }

    // torso
    const chest = mesh(GEO.chest, top, 0, 0.27, 0)
    chest.scale.set(1.08, 1, 0.78)
    const hips = mesh(GEO.ball, look.skirt ? top : bottom, 0, 0.02, 0)
    hips.scale.set(0.165, 0.12, 0.125)
    const neck = mesh(GEO.fore, skin, 0, 0.55, 0)
    neck.scale.set(1.15, 0.5, 1.15)
    this.spine.add(chest, neck)
    this.head.position.y = 0.72
    this.spine.add(this.head)
    if (look.backpack) {
      const pack = mesh(GEO.box, mat(look.backpack, 0.9), 0, 0.3, -0.17)
      pack.scale.set(0.27, 0.36, 0.13)
      const pocket = mesh(GEO.box, mat(look.backpack, 0.75), 0, 0.22, -0.245)
      pocket.scale.set(0.2, 0.16, 0.03)
      this.spine.add(pack, pocket)
    }
    if (look.lanyard) {
      const card = mesh(GEO.box, mat('#f6efdf', 0.6), 0.02, 0.2, 0.128)
      card.scale.set(0.055, 0.075, 0.008)
      const cord = mesh(GEO.box, mat('#3f6f7a', 0.6), 0.02, 0.36, 0.124)
      cord.scale.set(0.012, 0.26, 0.006)
      this.spine.add(card, cord)
    }

    // arms: sleeves for adults, bare forearms for the students
    const arm = (side: number, shoulder: THREE.Group, elbow: THREE.Group) => {
      shoulder.position.set(side * 0.205, 0.47, 0)
      shoulder.add(mesh(GEO.upper, top, 0, -0.13, 0))
      elbow.position.y = -0.27
      elbow.add(mesh(GEO.fore, adult ? top : skin, 0, -0.12, 0))
      const hand = mesh(GEO.ball, skin, 0, -0.27, 0)
      hand.scale.set(0.043, 0.052, 0.035)
      elbow.add(hand)
      shoulder.add(elbow)
      this.spine.add(shoulder)
    }
    arm(1, this.lArm, this.lElbow)
    arm(-1, this.rArm, this.rElbow)
    this.phone = mesh(GEO.box, new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.3, emissive: '#9fc4ff', emissiveIntensity: 0.55 }), 0, -0.33, 0.035)
    this.phone.scale.set(0.07, 0.13, 0.012)
    this.phone.visible = false
    this.rElbow.add(this.phone)

    // legs
    const leg = (side: number, hip: THREE.Group, knee: THREE.Group) => {
      hip.position.set(side * 0.085, 0, 0)
      hip.add(mesh(GEO.thigh, look.skirt ? skin : bottom, 0, -0.2, 0))
      knee.position.y = -0.4
      knee.add(mesh(GEO.shin, look.skirt ? skin : bottom, 0, -0.19, 0))
      knee.add(mesh(GEO.shoe, shoes, 0, -0.395, 0.045))
      hip.add(knee)
      this.pelvis.add(hip)
    }
    leg(1, this.lLeg, this.lKnee)
    leg(-1, this.rLeg, this.rKnee)
    if (look.skirt) this.pelvis.add(mesh(GEO.skirt, bottom, 0, -0.14, 0))

    this.pelvis.add(hips, this.spine)
    this.pelvis.position.y = 0.84
    this.body.add(this.pelvis)
    this.body.scale.setScalar(this.scale)
    this.body.position.y = 0.035 // pavements are this thick
    this.root.add(this.body)

    this.ring = new THREE.Mesh(GEO.ring, new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0, depthWrite: false }))
    this.ring.rotation.x = -Math.PI / 2
    this.ring.position.y = 0.2
    this.root.add(this.ring)
    if (name) {
      const hit = new THREE.Mesh(GEO.hit, new THREE.MeshBasicMaterial({ visible: false }))
      hit.position.y = 0.92
      hit.userData.figure = this
      this.root.add(hit)
      this.hit = hit
    }
    this.repaint(0, 0)
  }

  /** Invisible volume used for mouse picking. */
  hit: THREE.Mesh | null = null

  private buildHair(hair: THREE.Material, mesh: (g: THREE.BufferGeometry, m: THREE.Material, x?: number, y?: number, z?: number) => THREE.Mesh) {
    const style = this.look.hairStyle
    if (style === 'bald') return
    const cap = mesh(GEO.cap, hair, 0, 0.012, -0.004)
    cap.rotation.x = -0.6
    cap.scale.set(1.02, 1.12, 1.04)
    if (style === 'crop') cap.scale.set(1.01, 1.06, 1.02)
    if (style === 'curly') cap.scale.set(1.16, 1.3, 1.16)
    this.head.add(cap)
    const blob = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      const b = mesh(GEO.ball, hair, x, y, z)
      b.scale.set(sx, sy, sz)
      this.head.add(b)
    }
    if (style === 'short') blob(0.03, 0.135, 0.085, 0.1, 0.045, 0.07)
    if (style === 'long') {
      blob(0, -0.1, -0.075, 0.15, 0.2, 0.09)
      blob(0.11, -0.05, -0.02, 0.05, 0.16, 0.08)
      blob(-0.11, -0.05, -0.02, 0.05, 0.16, 0.08)
      blob(-0.04, 0.125, 0.09, 0.11, 0.05, 0.06)
    }
    if (style === 'ponytail') {
      blob(0, 0.06, -0.19, 0.045, 0.045, 0.05)
      blob(0, -0.06, -0.21, 0.05, 0.14, 0.05)
      blob(0.04, 0.125, 0.09, 0.1, 0.045, 0.06)
    }
    if (style === 'bun') blob(0, 0.16, -0.1, 0.075, 0.07, 0.075)
    if (style === 'curly') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2
        blob(Math.cos(a) * 0.11, 0.13 + (i % 2) * 0.03, Math.sin(a) * 0.1 - 0.02, 0.07, 0.065, 0.07)
      }
    }
  }

  get position() {
    return this.root.position
  }

  /** Height of the head above the ground, for labels and camera framing. */
  get headHeight() {
    return (1.56 - this.pose.drop) * this.scale
  }

  place(x: number, z: number, facing: number) {
    this.root.position.set(x, 0, z)
    this.facing = facing
    this.root.rotation.y = facing
    this.target = null
    this.afterWalk = null
    this.gesture = false
  }

  /** Walk to a spot, then take up a state there. */
  walkTo(x: number, z: number, facing: number, anim: Anim, speed = 1.5) {
    const d = Math.hypot(x - this.root.position.x, z - this.root.position.z)
    if (d < 0.25) {
      this.facing = facing
      this.anim = anim
      this.target = null
      return
    }
    this.target = new THREE.Vector3(x, 0, z)
    this.afterWalk = { anim, facing }
    this.walkSpeed = speed
  }

  get walking() {
    return !!this.target
  }

  set(emo?: Emotion, anim?: Anim) {
    if (emo) this.emo = emo
    if (anim) {
      const stays = SEATED.includes(this.anim) && (anim === 'talk' || anim === 'listen' || anim === 'idle')
      if (stays) this.gesture = anim === 'talk'
      else {
        this.gesture = false
        if (this.target && this.afterWalk) this.afterWalk.anim = anim
        else this.anim = anim
      }
    }
  }

  private repaint(blink: number, talk: number) {
    const key = `${this.emo}|${blink}|${talk.toFixed(1)}`
    if (key === this.drawn) return
    this.drawn = key
    paintFace(this.ctx, this.look, this.emo, blink, talk)
    this.faceTex.needsUpdate = true
  }

  /** `near` is false for people far from the camera: they skip face updates. */
  update(dt: number, t: number, near: boolean) {
    let state: Anim = this.anim
    if (this.target) {
      const to = tmp.copy(this.target).sub(this.root.position)
      const dist = to.length()
      const step = this.walkSpeed * dt
      if (dist <= step) {
        this.root.position.copy(this.target)
        this.target = null
        if (this.afterWalk) {
          this.anim = this.afterWalk.anim
          this.facing = this.afterWalk.facing
        }
        state = this.anim
      } else {
        this.root.position.addScaledVector(to, step / dist)
        this.facing = Math.atan2(to.x, to.z)
        this.stride += step * 2.5 / this.scale
        state = 'walk'
      }
    } else if (this.speaking && (state === 'idle' || state === 'listen')) {
      state = 'talk'
    }

    // turn the body smoothly towards its facing
    let dy = this.facing - this.root.rotation.y
    dy = Math.atan2(Math.sin(dy), Math.cos(dy))
    this.root.rotation.y += dy * Math.min(1, dt * 7)

    const want = { ...REST, ...STATES[state](t + this.seed, this) }
    if (SEATED.includes(state) && (this.speaking || this.gesture)) {
      const g = STATES.talk(t + this.seed, this)
      Object.assign(want, { rsx: g.rsx, rsz: g.rsz, re: g.re, lsx: g.lsx, lsz: g.lsz, le: g.le, headP: g.headP, headR: g.headR, lean: 0.12 })
    }
    if (this.gazeAt && state !== 'walk') {
      const to = tmp.copy(this.gazeAt).sub(this.root.position)
      let yaw = Math.atan2(to.x, to.z) - this.root.rotation.y
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw))
      const flat = Math.hypot(to.x, to.z)
      const pitch = -Math.atan2(this.gazeAt.y - this.headHeight, flat)
      const sadness = state === 'sad' || state === 'sitSad' ? 0.35 : 1
      want.headY = THREE.MathUtils.clamp(yaw, -1.05, 1.05) * sadness
      want.headP = (want.headP ?? 0) * (1 - sadness * 0.6) + THREE.MathUtils.clamp(pitch, -0.5, 0.6) * sadness
      want.twist = (want.twist ?? 0) + THREE.MathUtils.clamp(yaw, -0.5, 0.5) * 0.3
    }
    const k = 1 - Math.exp(-dt * (state === 'walk' ? 14 : 7))
    for (const key of KEYS) this.pose[key] += (want[key] - this.pose[key]) * k
    const p = this.pose

    this.pelvis.position.y = 0.84 - p.drop + p.bob
    // a seated or kneeling body shifts so the seat, not the feet, is the anchor
    this.pelvis.position.z = SEATED.includes(state) ? -0.05 : 0
    this.spine.rotation.set(p.lean, p.twist, 0)
    this.head.rotation.set(p.headP, p.headY - p.twist * 0.5, p.headR)
    this.lArm.rotation.set(-p.lsx, 0, p.lsz)
    this.rArm.rotation.set(-p.rsx, 0, -p.rsz)
    this.lElbow.rotation.x = -p.le
    this.rElbow.rotation.x = -p.re
    this.lLeg.rotation.x = -p.lh
    this.rLeg.rotation.x = -p.rh
    this.lKnee.rotation.x = p.lk
    this.rKnee.rotation.x = p.rk
    this.phone.visible = PHONE.includes(state)

    // selection ring
    const ringMat = this.ring.material as THREE.MeshBasicMaterial
    const wantRing = this.ringAllowed ? (this.highlighted ? 0.95 : this.name ? 0.28 + Math.sin(t * 2.4 + this.seed) * 0.12 : 0) : 0
    ringMat.opacity += (wantRing - ringMat.opacity) * Math.min(1, dt * 8)
    this.ring.visible = ringMat.opacity > 0.02
    this.ring.scale.setScalar(this.highlighted ? 1.12 + Math.sin(t * 5) * 0.04 : 1)

    if (!near) return
    if (t > this.blinkAt) this.blinkAt = t + 2.2 + ((this.seed * 7.3 + t) % 3.4)
    const blink = this.blinkAt - t > 0 && this.blinkAt - t < 0.13 ? 1 : 0
    const talk = this.speaking ? Math.round((0.5 + 0.5 * Math.sin(t * 13 + this.seed)) * 4) / 4 : 0
    this.repaint(blink, talk)
  }
}
