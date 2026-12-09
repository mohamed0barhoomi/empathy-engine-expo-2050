/**
 * A realistic inhabitant: a skinned human body with a real skeleton, motion-
 * captured animation and face shapes for expressions.
 *
 * Models and animations: Microsoft Rocketbox Avatar Library (MIT licence),
 * prepared by scripts/convert-people.mjs into public/people.
 *
 * `Person` offers the same controls as the older code-built `Figure`, so the
 * guided story, the free city and the conversations all drive people the same way.
 */
import * as THREE from 'three'
import type { Anim, Emotion } from '../story/types.ts'

export type Feeling = Emotion | 'afraid' | 'embarrassed' | 'relieved' | 'confident' | 'uncomfortable'
export type Gesture = 'shrug' | 'nod' | 'shake' | 'think' | 'wave' | 'laugh'
export type Motion = Anim | 'run'

interface AvatarJson {
  name: string
  vertices: number
  position: [number, number]; normal: [number, number]; uv: [number, number]
  skinIndex: [number, number]; skinWeight: [number, number]; inverses: [number, number]
  groups: [number, number, number][]
  materials: string[]
  morphs: Record<string, { index: [number, number]; delta: [number, number] }>
  skinBones: number
  bones: { name: string; parent: number; p: number[]; q: number[]; s: number[] }[]
  bindMatrix: number[]; rootMatrix: number[]; meshMatrix: number[]
  height: number
}
interface Avatar {
  json: AvatarJson
  geometry: THREE.BufferGeometry
  materials: THREE.Material[]
  inverses: THREE.Matrix4[]
  female: boolean
}
interface ClipInfo { name: string; fps: number; frames: number; duration: number; bones: string[]; quat: number; pos: number; speed: number }

const BASE = `${import.meta.env.BASE_URL}people/`
const avatars = new Map<string, Avatar>()
const clips = new Map<string, THREE.AnimationClip>()
const clipSpeed = new Map<string, number>()
const refPelvis = { m: 90, f: 86 }
let loaded = false

export const peopleReady = () => loaded
export const hasAvatar = (name: string) => avatars.has(name)

const texLoader = new THREE.TextureLoader()
function texture(file: string) {
  const t = texLoader.load(BASE + file)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

async function loadAvatar(name: string) {
  const [json, bin] = await Promise.all([
    fetch(`${BASE}${name}.json`).then((r) => { if (!r.ok) throw new Error(name); return r.json() as Promise<AvatarJson> }),
    fetch(`${BASE}${name}.bin`).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer() }),
  ])
  const f32 = ([at, n]: [number, number]) => new Float32Array(bin, at, n)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(f32(json.position), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(f32(json.normal), 3))
  g.setAttribute('uv', new THREE.BufferAttribute(f32(json.uv), 2))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from(new Uint8Array(bin, json.skinIndex[0], json.skinIndex[1])), 4))
  g.setAttribute('skinWeight', new THREE.BufferAttribute(f32(json.skinWeight), 4))
  for (const [start, count, mat] of json.groups) g.addGroup(start, count, mat)
  const morphs: THREE.BufferAttribute[] = []
  for (const [key, m] of Object.entries(json.morphs)) {
    const full = new Float32Array(json.vertices * 3)
    const idx = new Uint32Array(bin, m.index[0], m.index[1])
    const del = f32(m.delta)
    for (let i = 0; i < idx.length; i++) {
      full[idx[i] * 3] = del[i * 3]; full[idx[i] * 3 + 1] = del[i * 3 + 1]; full[idx[i] * 3 + 2] = del[i * 3 + 2]
    }
    const a = new THREE.BufferAttribute(full, 3)
    a.name = key
    morphs.push(a)
  }
  g.morphAttributes.position = morphs
  g.morphTargetsRelative = true
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 90, 0), 140)
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-90, -5, -90), new THREE.Vector3(90, 200, 90))
  const materials = json.materials.map((m) => {
    const kind = m.includes('opacity') ? 'opacity' : m.includes('head') ? 'head' : 'body'
    const map = texture(`${name}_${kind}.webp`)
    return kind === 'opacity'
      ? new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.7, metalness: 0 })
      : new THREE.MeshStandardMaterial({ map, roughness: kind === 'head' ? 0.62 : 0.82, metalness: 0 })
  })
  const inv = f32(json.inverses)
  const inverses = json.bones.slice(0, json.skinBones).map((_, i) => new THREE.Matrix4().fromArray(inv, i * 16))
  avatars.set(name, { json, geometry: g, materials, inverses, female: name.startsWith('Female') })
}

async function loadClips() {
  const [index, bin] = await Promise.all([
    fetch(`${BASE}anims.json`).then((r) => r.json() as Promise<ClipInfo[]>),
    fetch(`${BASE}anims.bin`).then((r) => r.arrayBuffer()),
  ])
  for (const c of index) {
    const times = new Float32Array(c.frames)
    for (let i = 0; i < c.frames; i++) times[i] = i / c.fps
    const q = new Int16Array(bin, c.quat, c.frames * c.bones.length * 4)
    const tracks: THREE.KeyframeTrack[] = c.bones.map((b, bi) => {
      const v = new Float32Array(c.frames * 4)
      for (let f = 0; f < c.frames; f++) {
        const o = (f * c.bones.length + bi) * 4
        v[f * 4] = q[o] / 32767; v[f * 4 + 1] = q[o + 1] / 32767; v[f * 4 + 2] = q[o + 2] / 32767; v[f * 4 + 3] = q[o + 3] / 32767
      }
      return new THREE.QuaternionKeyframeTrack(`${b}.quaternion`, times, v)
    }).filter((tr) => tr.name.startsWith('Bip01'))
    const pos = new Float32Array(bin, c.pos, c.frames * 3)
    tracks.push(new THREE.VectorKeyframeTrack('Bip01.position', times, pos))
    clips.set(c.name, new THREE.AnimationClip(c.name, c.duration, tracks))
    clipSpeed.set(c.name, c.speed)
    if (c.name === 'm_idle_neutral_01') refPelvis.m = pos[1]
    if (c.name === 'f_idle_neutral_01') refPelvis.f = pos[1]
  }
}

/** Load the motion clips and the named bodies. Resolves false if anything is missing. */
export async function loadPeople(names: string[]): Promise<boolean> {
  try {
    await Promise.all([loadClips(), ...[...new Set(names)].map(loadAvatar)])
    loaded = true
  } catch (e) {
    console.warn('Realistic people could not be loaded; using the simple figures. ' + String((e as Error)?.stack ?? e))
    loaded = false
  }
  return loaded
}

/* ------------------------------------------------------------ expressions */

type Face = Partial<Record<string, number>>
const FACES: Record<Feeling, Face> = {
  neutral: {},
  happy: { smileL: 0.7, smileR: 0.7, cheek: 0.5, squintL: 0.2, squintR: 0.2 },
  laugh: { smileL: 1, smileR: 1, cheek: 0.9, jawOpen: 0.35, squintL: 0.5, squintR: 0.5 },
  sad: { frownL: 0.8, frownR: 0.8, browInnerUp: 0.9, lookDownL: 0.5, lookDownR: 0.5 },
  hurt: { frownL: 0.9, frownR: 0.9, browInnerUp: 1, squintL: 0.3, squintR: 0.3, press: 0.4, pressR: 0.4, lookDownL: 0.35, lookDownR: 0.35 },
  anxious: { browInnerUp: 0.8, wideL: 0.3, wideR: 0.3, stretchL: 0.35, stretchR: 0.35, press: 0.3, pressR: 0.3 },
  angry: { browDownL: 1, browDownR: 1, sneer: 0.5, sneerR: 0.5, press: 0.6, pressR: 0.6, squintL: 0.35, squintR: 0.35 },
  smug: { smileL: 0.75, smileR: 0.1, browUpL: 0.5, squintL: 0.25, squintR: 0.25 },
  guilty: { browInnerUp: 0.7, frownL: 0.4, frownR: 0.4, lookDownL: 0.8, lookDownR: 0.8, press: 0.3, pressR: 0.3 },
  surprised: { browInnerUp: 0.7, browUpL: 0.9, browUpR: 0.9, wideL: 0.9, wideR: 0.9, jawOpen: 0.3 },
  caring: { smileL: 0.3, smileR: 0.3, browInnerUp: 0.55 },
  thinking: { browDownL: 0.3, browUpR: 0.5, press: 0.3, pressR: 0.3 },
  afraid: { browInnerUp: 1, wideL: 0.8, wideR: 0.8, stretchL: 0.7, stretchR: 0.7, jawOpen: 0.12 },
  embarrassed: { lookDownL: 0.7, lookDownR: 0.7, smileL: 0.2, smileR: 0.2, browInnerUp: 0.5, press: 0.5, pressR: 0.5 },
  relieved: { smileL: 0.45, smileR: 0.45, browInnerUp: 0.35, cheek: 0.3, blinkL: 0.15, blinkR: 0.15 },
  confident: { smileL: 0.3, smileR: 0.3, browDownL: 0.15, browDownR: 0.15 },
  uncomfortable: { browInnerUp: 0.5, frownL: 0.3, frownR: 0.3, press: 0.55, pressR: 0.55, squintL: 0.2, squintR: 0.2 },
}

const low: Feeling[] = ['sad', 'hurt', 'guilty', 'embarrassed']
const tense: Feeling[] = ['anxious', 'afraid', 'uncomfortable']

/** Which motion clip plays for a pose and a feeling. */
function clipFor(motion: Motion, emo: Feeling, female: boolean): string {
  const g = female ? 'f' : 'm'
  const pick = (...names: string[]) => names.find((n) => clips.has(n)) ?? `${g}_idle_neutral_01`
  const isLow = low.includes(emo)
  const isTense = tense.includes(emo)
  switch (motion) {
    case 'walk': return isLow || isTense ? pick(`${g}_walk_slow_01`) : emo === 'smug' || emo === 'confident' ? pick(`${g}_walk_cool_01`, `${g}_walk_neutral_01`) : pick(`${g}_walk_neutral_01`)
    case 'run': return pick(`${g}_run_neutral_01`)
    case 'talk': case 'point':
      return emo === 'angry' ? pick(`${g}_gestic_talk_angry_01`, 'm_gestic_talk_angry_01')
        : isTense || emo === 'guilty' || emo === 'embarrassed' ? pick(`${g}_gestic_talk_nervous_01`)
        : isLow ? pick(`${g}_gestic_talk_sad_01`)
        : emo === 'smug' || emo === 'confident' ? pick(female ? 'f_gestic_talk_self-assured_01' : 'm_gestic_talk_cool')
        : emo === 'caring' || emo === 'relieved' ? pick('m_gestic_talk_relaxed_01')
        : pick(`${g}_gestic_talk_neutral_01`)
    case 'listen': case 'sad':
      return motion === 'sad' || isLow ? pick(`${g}_gestic_listen_sad_01`)
        : emo === 'angry' ? pick('m_gestic_listen_angry_01')
        : isTense ? pick(`${g}_gestic_listen_nervous_01`)
        : pick(`${g}_gestic_listen_neutral_01`)
    case 'phone': return pick(`${g}_cell_phone_textmessage`)
    case 'laugh': return pick(`${g}_gestic_laugh_loud`)
    case 'sit': case 'sitPhone': return pick(`${g}_sit_chair_idle_neutral_01`)
    case 'sitSad': return pick('m_sit_chair_idle_nervous_01')
    case 'crossed': return pick('m_idle_angry_02')
    case 'kneel': return pick('m_crouch_idle')
    case 'wave': return pick(`${g}_wave_01`)
    default:
      return emo === 'angry' ? pick('m_idle_angry_02') : isLow || isTense ? pick(`${g}_idle_nervous_03`) : pick(`${g}_idle_neutral_01`)
  }
}
const GESTURES: Record<Gesture, string> = {
  shrug: 'm_gestic_shrug_01', nod: 'm_gestic_listen_accept_01', shake: 'm_gestic_listen_deny_01',
  think: 'm_gestic_thoughtful_01', wave: 'm_wave_01', laugh: 'm_gestic_laugh_loud',
}

const ringGeo = new THREE.RingGeometry(0.42, 0.52, 40)
const hitGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.85, 8)
const UP = new THREE.Vector3(0, 1, 0)
const qa = new THREE.Quaternion()
const qb = new THREE.Quaternion()
const qc = new THREE.Quaternion()
const va = new THREE.Vector3()

const bandGeo = new THREE.TorusGeometry(3.7, 0.8, 8, 20)
const earGeo = new THREE.SphereGeometry(1, 10, 8)

export class Person {
  /** The light of the wrist band and earpiece: set to the colour of what this person feels. */
  bandMat!: THREE.MeshStandardMaterial
  private worn: THREE.Mesh[] = []
  readonly root = new THREE.Group()
  readonly seed: number
  readonly name: string | null
  readonly look: { height: number }
  readonly female: boolean
  anim: Motion = 'idle'
  emo: Feeling = 'neutral'
  speaking = false
  gazeAt: THREE.Vector3 | null = null
  highlighted = false
  ringAllowed = true
  hit: THREE.Mesh | null = null
  /** Set by whoever steers this person directly (the player). Metres per second. */
  readonly drive = new THREE.Vector2()

  private rig = new THREE.Group()
  private mesh: THREE.SkinnedMesh
  private mixer: THREE.AnimationMixer
  private bip: THREE.Bone
  private head: THREE.Bone
  private neck: THREE.Bone
  private current: THREE.AnimationAction | null = null
  private currentName = ''
  private gesture: THREE.AnimationAction | null = null
  private gestureUntil = 0
  private ring: THREE.Mesh
  private pelvisRatio: number
  private scale: number
  private face: Record<string, number> = {}
  private blinkAt: number
  private target: THREE.Vector3 | null = null
  private afterWalk: { anim: Motion; facing: number } | null = null
  private walkSpeed = 1.4
  private facing = 0
  private moving = false
  private gazeYaw = 0
  private gazePitch = 0
  private clock = 0

  constructor(avatar: string, seed: number, name: string | null = null, heightScale = 1) {
    const a = avatars.get(avatar)!
    this.seed = seed
    this.name = name
    this.female = a.female
    this.scale = 0.01 * heightScale
    this.look = { height: (a.json.height / 100) * heightScale }
    this.blinkAt = 1 + (seed % 4)

    const bones = a.json.bones.map((b) => {
      const bone = new THREE.Bone()
      bone.name = b.name
      bone.position.fromArray(b.p)
      bone.quaternion.fromArray(b.q)
      bone.scale.fromArray(b.s)
      return bone
    })
    const arm = new THREE.Group()
    new THREE.Matrix4().fromArray(a.json.rootMatrix).decompose(arm.position, arm.quaternion, arm.scale)
    a.json.bones.forEach((b, i) => (b.parent >= 0 ? bones[b.parent] : arm).add(bones[i]))
    this.mesh = new THREE.SkinnedMesh(a.geometry, a.materials)
    new THREE.Matrix4().fromArray(a.json.meshMatrix).decompose(this.mesh.position, this.mesh.quaternion, this.mesh.scale)
    this.rig.add(arm, this.mesh)
    this.rig.scale.setScalar(this.scale)
    this.rig.updateMatrixWorld(true)
    this.mesh.bind(new THREE.Skeleton(bones.slice(0, a.json.skinBones), a.inverses), new THREE.Matrix4().fromArray(a.json.bindMatrix))
    this.mesh.castShadow = true
    this.mesh.receiveShadow = false
    this.mesh.frustumCulled = false
    this.root.add(this.rig)

    const by = (n: string) => bones.find((b) => b.name === n)!
    this.bip = by('Bip01')
    this.head = by('Bip01_Head')
    this.neck = by('Bip01_Neck')
    this.pelvisRatio = this.bip.position.y / (a.female ? refPelvis.f : refPelvis.m) || 1
    this.mixer = new THREE.AnimationMixer(arm)
    // what people wear in 2050: a band on the wrist whose light is the feeling the Empathy Lens reads, and an earpiece
    this.bandMat = new THREE.MeshStandardMaterial({ color: '#f4f4f0', emissive: '#5fb4ff', emissiveIntensity: 1.6, roughness: 0.35 })
    const band = new THREE.Mesh(bandGeo, this.bandMat)
    band.rotation.y = Math.PI / 2
    band.position.set(24.6, 0, 0)
    by('Bip01_L_Forearm').add(band)
    const ear = new THREE.Mesh(earGeo, this.bandMat)
    ear.position.set(9.4, 0.8, 7.9)
    ear.scale.set(1.5, 0.7, 0.5)
    this.head.add(ear)
    this.worn = [band, ear]

    this.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0, depthWrite: false }))
    this.ring.rotation.x = -Math.PI / 2
    this.ring.position.y = 0.03
    this.root.add(this.ring)
    this.hit = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }))
    this.hit.position.y = 0.92
    this.hit.userData.figure = this
    this.root.add(this.hit)
    this.play(true)
  }

  /** Show this body as a hologram: one see-through material, no shadow, no ring. */
  hologram(mat: THREE.Material) {
    for (const w of this.worn) w.visible = false
    this.mesh.material = mat
    this.mesh.castShadow = false
    this.ringAllowed = false
  }

  get position() { return this.root.position }
  get headHeight() {
    const sit = this.anim === 'sit' || this.anim === 'sitSad' || this.anim === 'sitPhone' || this.anim === 'kneel'
    return this.look.height * (sit ? 0.7 : 0.93)
  }
  get walking() { return !!this.target }
  get heading() { return this.facing }

  place(x: number, z: number, facing: number) {
    this.root.position.set(x, 0, z)
    this.facing = facing
    this.root.rotation.y = facing
    this.target = null
    this.afterWalk = null
  }

  walkTo(x: number, z: number, facing: number, anim: Anim | Motion, speed = 1.3) {
    this.target = new THREE.Vector3(x, 0, z)
    this.afterWalk = { anim, facing }
    this.walkSpeed = speed
  }

  stop() {
    this.target = null
    this.afterWalk = null
  }

  turnTo(x: number, z: number) {
    this.facing = Math.atan2(x - this.root.position.x, z - this.root.position.z)
  }

  set(emo?: Feeling, anim?: Anim | Motion) {
    if (emo) this.emo = emo
    if (anim) {
      const seated = this.anim === 'sit' || this.anim === 'sitSad' || this.anim === 'sitPhone'
      // someone sitting keeps their seat while they talk or listen
      if (!(seated && (anim === 'talk' || anim === 'listen' || anim === 'idle' || anim === 'sad'))) this.anim = anim
    }
  }

  /** A short one-off movement on top of the current pose. */
  gestureNow(g: Gesture) {
    const clip = clips.get(GESTURES[g])
    if (!clip) return
    this.gesture?.fadeOut(0.25)
    const act = this.mixer.clipAction(clip)
    act.reset().setLoop(THREE.LoopOnce, 1)
    act.clampWhenFinished = false
    act.fadeIn(0.25).play()
    this.gesture = act
    this.gestureUntil = this.clock + Math.min(clip.duration, 3.2) - 0.3
  }

  private play(first = false) {
    const motion: Motion = this.moving ? (this.walkSpeed > 2.5 ? 'run' : 'walk') : this.anim
    const name = clipFor(motion, this.emo, this.female)
    if (name === this.currentName) return
    const clip = clips.get(name)
    if (!clip) return
    const act = this.mixer.clipAction(clip)
    act.reset()
    act.time = motion === 'walk' || motion === 'run' ? 0 : (this.seed * 1.37) % Math.max(0.1, clip.duration - 1)
    if (first || !this.current) act.play()
    else {
      act.play()
      this.current.crossFadeTo(act, motion === 'walk' || motion === 'run' ? 0.25 : 0.45, false)
    }
    const sp = clipSpeed.get(name) ?? 0
    act.timeScale = sp > 0 ? THREE.MathUtils.clamp(this.walkSpeed / sp, 0.7, 1.5) : 1
    this.current = act
    this.currentName = name
  }

  update(dt: number, t: number, near: boolean) {
    this.clock += dt
    const p = this.root.position
    let moving = false
    // steering by the player
    if (this.drive.lengthSq() > 0.01) {
      const sp = this.drive.length()
      p.x += this.drive.x * dt
      p.z += this.drive.y * dt
      this.facing = Math.atan2(this.drive.x, this.drive.y)
      this.walkSpeed = sp
      this.target = null
      moving = true
    } else if (this.target) {
      const dx = this.target.x - p.x
      const dz = this.target.z - p.z
      const d = Math.hypot(dx, dz)
      const step = this.walkSpeed * dt
      if (d <= Math.max(step, 0.05)) {
        p.x = this.target.x
        p.z = this.target.z
        this.target = null
        if (this.afterWalk) {
          this.facing = this.afterWalk.facing
          this.anim = this.afterWalk.anim
          this.afterWalk = null
        }
      } else {
        p.x += (dx / d) * step
        p.z += (dz / d) * step
        this.facing = Math.atan2(dx, dz)
        moving = true
      }
    }
    this.moving = moving
    let dr = this.facing - this.root.rotation.y
    dr = Math.atan2(Math.sin(dr), Math.cos(dr))
    this.root.rotation.y += dr * Math.min(1, dt * (moving ? 9 : 5))

    this.play()
    if (this.gesture && this.clock > this.gestureUntil) {
      this.gesture.fadeOut(0.3)
      this.gesture = null
    }
    if (!near && !moving) {
      // far away and standing: advance cheaply
      if (Math.floor(t * 8 + this.seed) % 3 !== 0) return
      dt *= 3
    }
    this.mixer.update(dt)
    this.bip.position.y *= this.pelvisRatio

    // look at something: turn neck and head towards it, within what a neck can do
    let wantYaw = 0
    let wantPitch = low.includes(this.emo) ? 0.28 : 0
    if (this.gazeAt && !moving) {
      va.copy(this.gazeAt).sub(p)
      const yaw = Math.atan2(va.x, va.z) - this.root.rotation.y
      const y = Math.atan2(Math.sin(yaw), Math.cos(yaw))
      if (Math.abs(y) < 1.9) {
        wantYaw = THREE.MathUtils.clamp(y, -1.1, 1.1)
        wantPitch += THREE.MathUtils.clamp(-Math.atan2(va.y - this.headHeight, Math.hypot(va.x, va.z)), -0.5, 0.5)
        if (low.includes(this.emo) || this.emo === 'afraid') wantYaw *= 0.45
      }
    }
    const k = 1 - Math.exp(-dt * 5)
    this.gazeYaw += (wantYaw - this.gazeYaw) * k
    this.gazePitch += (wantPitch - this.gazePitch) * k
    if (Math.abs(this.gazeYaw) > 0.01 || Math.abs(this.gazePitch) > 0.01) {
      this.neck.parent!.updateWorldMatrix(true, false)
      for (const [bone, share] of [[this.neck, 0.4], [this.head, 0.6]] as [THREE.Bone, number][]) {
        bone.updateWorldMatrix(false, false)
        bone.parent!.getWorldQuaternion(qa)
        bone.getWorldQuaternion(qb)
        qc.setFromAxisAngle(UP, this.gazeYaw * share)
        qb.premultiply(qc)
        va.set(1, 0, 0).applyAxisAngle(UP, this.root.rotation.y)
        qc.setFromAxisAngle(va, this.gazePitch * share)
        qb.premultiply(qc)
        bone.quaternion.copy(qa.invert().multiply(qb))
      }
    }

    // face
    if (near) {
      const want = FACES[this.emo] ?? FACES.neutral
      const dict = this.mesh.morphTargetDictionary!
      const inf = this.mesh.morphTargetInfluences!
      this.blinkAt -= dt
      const blink = this.blinkAt < 0.12 ? 1 : 0
      if (this.blinkAt < 0) this.blinkAt = 2 + ((this.seed * 7 + t) % 3.5)
      const talk = this.speaking ? 0.5 + 0.5 * Math.sin(t * 13 + this.seed) * Math.sin(t * 7.3) : 0
      const kf = 1 - Math.exp(-dt * 7)
      for (const key in dict) {
        let w = want[key] ?? 0
        if (key === 'blinkL' || key === 'blinkR') w = Math.max(w, blink)
        if (this.speaking) {
          if (key === 'jawOpen') w = Math.max(w, 0.1 + Math.max(0, talk) * 0.42)
          if (key === 'vO') w = Math.max(0, Math.sin(t * 5.1 + this.seed)) * 0.35
          if (key === 'vE') w = Math.max(0, Math.sin(t * 6.7 + 2)) * 0.3
        }
        const cur = this.face[key] ?? 0
        const next = key.startsWith('blink') ? w : cur + (w - cur) * kf
        this.face[key] = next
        inf[dict[key]] = next
      }
    }

    const show = this.highlighted && this.ringAllowed
    const m = this.ring.material as THREE.MeshBasicMaterial
    m.opacity += ((show ? 0.9 : 0) - m.opacity) * Math.min(1, dt * 8)
    this.ring.visible = m.opacity > 0.02
    if (this.ring.visible) this.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.04)
  }
}
