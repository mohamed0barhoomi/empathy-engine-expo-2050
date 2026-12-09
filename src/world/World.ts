/**
 * The real-time world: renderer, sky and light, the drone camera on its route,
 * the cast, mouse picking and name labels. It reads the shared store every
 * frame and registers itself as the story's `director`.
 */
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { CHAR_IDS, PEOPLE } from '../story/characters.ts'
import type { Look } from '../story/characters.ts'
import type { Anim, CharId, Cue, StopId } from '../story/types.ts'
import { director } from '../state/director.ts'
import { startTalk } from '../state/runner.ts'
import { store } from '../state/store.ts'
import { SKY_SUN, skyPhoto } from './photo.ts'
import { buildCity } from './city.ts'
import type { City } from './city.ts'
import { Figure } from './figure.ts'
import { Person, peopleReady } from './person.ts'
import { Roam } from './Roam.ts'
import { byId } from '../city/inhabitants.ts'
import { meter } from '../city/society.ts'
import { buildFuture } from './future.ts'
import type { Future } from './future.ts'
import { Lens } from './lens.ts'

/** Someone in the town: a realistic body when those loaded, the simple figure otherwise. */
type Actor = Figure | Person
import { ROUTE, STOPS } from './route.ts'
import { LIGHTS, STAGES } from './staging.ts'
import type { Light, Spot } from './staging.ts'
import * as tex from './textures.ts'

const v = (a: [number, number, number]) => new THREE.Vector3(a[0], a[1], a[2])
const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
const smooth = (n: number) => n * n * (3 - 2 * n)

/** Scroll position of every waypoint, 0..1, from the `w` weights. */
const total = ROUTE.reduce((s, p) => s + p.w, 0)
let acc = 0
const WAY_Q = ROUTE.map((p) => (acc += p.w) / total)
/** Scroll position of every stop. */
/** Calibration of the sky picture: extra turn, and the colour of its horizon for the distance haze. */
const SKY_TURN = Number(new URLSearchParams(location.search).get('turn') ?? 0)
const SKY_HAZE = '#c3d3e2'

export const STOP_Q = STOPS.map((s) => WAY_Q[ROUTE.findIndex((p) => p.stop === s.id)])

/** Background people: who they are and what they do. */
interface Extra {
  fig: Actor
  path?: [number, number][]
  leg: number
  speed: number
}

const SKINS = ['#f0c9a8', '#e9b995', '#d9a47c', '#c98d66', '#a8714d', '#8a5a3c', '#6e452d']
const HAIRS = ['#15100d', '#2b1a14', '#5a3a22', '#8a3b22', '#c9a45a', '#6b6460', '#3a3530']
const TOPS = ['#d9634a', '#3f6f7a', '#e6c84f', '#7d9a78', '#8c4a5a', '#e8dcc6', '#5d6d8a', '#c98a5a', '#f1e8da', '#4a5568']
const BOTTOMS = ['#2f3a55', '#3a3530', '#4a5568', '#5b4a3f', '#2c3440', '#6b6257']
const STYLES: Look['hairStyle'][] = ['short', 'long', 'bun', 'curly', 'ponytail', 'crop']

export class World {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(46, 1, 0.3, 1600)
  private clock = new THREE.Clock()
  private city: City
  private cast = {} as Record<CharId, Actor>
  /** The free, living city (only with realistic bodies). */
  roam: Roam | null = null
  lens: Lens | null = null
  private future: Future
  /** Time of day in the living city, as a point on the story's day: midday, or evening. */
  private cityQ = -1
  private extras: Extra[] = []
  private posCurve: THREE.CatmullRomCurve3
  private lookCurve: THREE.CatmullRomCurve3

  private sun = new THREE.DirectionalLight(0xffffff, 3)
  private hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1)
  private sky: THREE.ShaderMaterial
  private clouds: THREE.Sprite[] = []
  private fog = new THREE.Fog(0xffffff, 100, 700)
  /** Contact shadows in corners and under things (ambient occlusion). Dropped on slow computers. */
  private composer: EffectComposer | null = null
  private ao: GTAOPass | null = null
  private aoWide: boolean | null = null
  private envAt = -1
  private dome!: THREE.Mesh
  /** The photographed sky as light, made once. */
  private skyEnv: THREE.Texture | null = null
  private skyOn = false

  /** Where the drone is, and where the visitor has asked it to be (0..1). */
  private q = 0
  private v = 0
  private target = 0
  private lastInput = -10
  private time = 0
  private stopIdx = 0
  private stagedFor = ''
  private pointer = new THREE.Vector2()
  private pointerPx = new THREE.Vector2(-1, -1)
  private ray = new THREE.Raycaster()
  private hover: Actor | null = null

  // close shot during conversations
  private focusIds: CharId[] | null = null
  private speaker: CharId | null = null
  private shotW = 0
  private shotPos = new THREE.Vector3()
  private shotLook = new THREE.Vector3()
  private camPos = new THREE.Vector3()
  private camLook = new THREE.Vector3()

  private labels = new Map<CharId, HTMLButtonElement>()
  private raf = 0
  private disposed = false
  private slow = 0
  private unsub: () => void
  private cleanups: (() => void)[] = []

  constructor(private canvas: HTMLCanvasElement, private labelLayer: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.02
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    this.scene.fog = this.fog
    this.scene.add(this.hemi)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    const sc = this.sun.shadow.camera
    sc.left = sc.bottom = -62
    sc.right = sc.top = 62
    sc.near = 1
    sc.far = 420
    this.sun.shadow.bias = -0.0005
    this.sun.shadow.normalBias = 0.05
    this.scene.add(this.sun, this.sun.target)

    // sky dome: a vertical gradient with a soft sun
    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 d;
        void main(){
          vec3 n = normalize(d);
          float h = clamp(n.y, -0.2, 1.0);
          vec3 c = mix(horizon, top, pow(max(h, 0.0), 0.55));
          c = mix(c, horizon * 0.82, clamp(-h * 5.0, 0.0, 1.0));
          float s = max(dot(n, sunDir), 0.0);
          c += sunCol * (pow(s, 380.0) * 2.2 + pow(s, 22.0) * 0.32 + pow(s, 4.0) * 0.1);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1300, 32, 16), this.sky)
    dome.frustumCulled = false
    this.scene.add(dome)
    this.dome = dome
    const r = tex.rng(77)
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.cloud(100 + (i % 5)), transparent: true, opacity: 0.8, depthWrite: false, fog: false }))
      const a = r() * Math.PI * 2
      const rad = 380 + r() * 420
      s.position.set(Math.cos(a) * rad, 150 + r() * 130, Math.sin(a) * rad)
      const sz = 220 + r() * 220
      s.scale.set(sz, sz * 0.42, 1)
      s.userData = { a, rad }
      this.clouds.push(s)
      this.scene.add(s)
    }

    this.city = buildCity()
    this.scene.add(this.city.group)
    this.buildCast()
    // what 2050 adds to the town; built before the people so that they learn to walk around it
    this.future = buildFuture()
    this.scene.add(this.future.group)
    if (peopleReady()) {
      this.roam = new Roam(this.scene, this.camera, canvas, labelLayer, this.city.group, this.cast as Record<CharId, Person>)
      this.lens = new Lens(this.scene, this.camera, canvas, labelLayer, this.roam.people)
    }
    else this.buildExtras()

    this.posCurve = new THREE.CatmullRomCurve3(ROUTE.map((p) => v(p.pos)), false, 'centripetal')
    this.lookCurve = new THREE.CatmullRomCurve3(ROUTE.map((p) => v(p.look)), false, 'centripetal')

    this.setupLook()
    this.wire()
    this.unsub = store.subscribe(() => this.onStore())
    this.resize()
    this.stage(true)
    this.renderer.compile(this.scene, this.camera)
    this.loop()
  }

  /** Light bounced from the sky onto every surface, and soft contact shadows. */
  private setupLook() {
    if (new URLSearchParams(location.search).get('ao') === '0') return
    try {
      const w = this.canvas.clientWidth || window.innerWidth
      const h = this.canvas.clientHeight || window.innerHeight
      const rt = new THREE.WebGLRenderTarget(w, h, { samples: 2, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h) })
      const composer = new EffectComposer(this.renderer, rt)
      composer.addPass(new RenderPass(this.scene, this.camera))
      // reuse the depth of the main picture, so the town is not drawn a second time
      const ao = new GTAOPass(this.scene, this.camera, w, h, { depthTexture: composer.readBuffer.depthTexture! })
      ao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.2, thickness: 1.2, scale: 1.25, samples: 8 })
      ao.blendIntensity = 0.85
      composer.addPass(ao)
      composer.addPass(new OutputPass())
      this.composer = composer
      this.ao = ao
      this.sizeAo(w, h)
    } catch (e) {
      console.warn('Ambient occlusion is not available here.', e)
      this.composer = null
    }
  }

  /** The occlusion is worked out at half size: a soft effect, so the saving is invisible. */
  private sizeAo(w: number, h: number) {
    const k = this.renderer.getPixelRatio() * 0.5
    this.ao?.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)))
  }

  /** Re-capture the sky as the light that fills shadows and reflects in windows. */
  private refreshEnvironment(key: number) {
    if (Math.abs(key - this.envAt) < 0.06) return
    this.envAt = key
    const pm = new THREE.PMREMGenerator(this.renderer)
    const s = new THREE.Scene()
    s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 24, 12), this.sky))
    const old = this.scene.environment
    this.scene.environment = pm.fromScene(s, 0.04, 1, 400).texture
    this.scene.environmentIntensity = 0.5
    if (old !== this.skyEnv) old?.dispose()
    pm.dispose()
  }

  /**
   * The living city is always at midday, so it can use a photographed sky: as the
   * background, as the light that fills the shadows, and in every reflection.
   * The guided story keeps the painted sky, because its time of day changes.
   */
  private useSky(on: boolean, az: number) {
    const sky = skyPhoto()
    if (!sky) return false
    if (on) {
      // turn the picture so that its sun stands where the scene's sun lamp is
      const turn = SKY_TURN + az - (SKY_SUN.u - 0.5) * Math.PI * 2
      this.scene.backgroundRotation.set(0, turn, 0)
      this.scene.environmentRotation.set(0, turn, 0)
    }
    if (on === this.skyOn) return on
    this.skyOn = on
    this.dome.visible = !on
    for (const c of this.clouds) c.visible = !on
    if (on) {
      if (!this.skyEnv) {
        const pm = new THREE.PMREMGenerator(this.renderer)
        this.skyEnv = pm.fromEquirectangular(sky).texture
        pm.dispose()
      }
      const old = this.scene.environment
      this.scene.background = sky
      this.scene.environment = this.skyEnv
      this.scene.environmentIntensity = 0.75
      if (old !== this.skyEnv) old?.dispose()
    } else {
      this.scene.background = null
      this.scene.backgroundRotation.set(0, 0, 0)
      this.scene.environmentRotation.set(0, 0, 0)
      this.envAt = -1
    }
    return on
  }

  /* -------------------------------------------------------------- people */

  private buildCast() {
    CHAR_IDS.forEach((id, i) => {
      const fig: Actor = peopleReady() ? new Person(byId(id).avatar, i * 1.7 + 0.5, id, byId(id).scale) : new Figure(PEOPLE[id].look, i * 1.7 + 0.5, id)
      this.cast[id] = fig
      this.scene.add(fig.root)
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'tag'
      b.dataset.char = id
      b.innerHTML = `<span class="tag-name">${PEOPLE[id].name}</span><span class="tag-role">${PEOPLE[id].role}</span>`
      b.setAttribute('aria-label', `Talk to ${PEOPLE[id].name}, ${PEOPLE[id].role}`)
      b.addEventListener('click', () => startTalk(id))
      b.addEventListener('pointerenter', () => this.setHover(fig))
      b.addEventListener('pointerleave', () => this.setHover(null))
      b.addEventListener('focus', () => this.setHover(fig))
      b.addEventListener('blur', () => this.setHover(null))
      this.labelLayer.appendChild(b)
      this.labels.set(id, b)
    })
    // Maya's model: whole while she carries it, broken on the steps afterwards
    const base = new THREE.MeshStandardMaterial({ color: '#e8dcc6', roughness: 0.8 })
    const accent = new THREE.MeshStandardMaterial({ color: '#d9634a', roughness: 0.7 })
    const model = new THREE.Group()
    const mk = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, rz = 0) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
      o.position.set(x, y, z)
      o.rotation.z = rz
      o.castShadow = true
      return o
    }
    model.add(mk(0.42, 0.03, 0.3, base, 0, 0, 0), mk(0.09, 0.3, 0.09, base, -0.08, 0.16, 0), mk(0.11, 0.05, 0.11, accent, -0.08, 0.33, 0), mk(0.16, 0.1, 0.14, base, 0.1, 0.06, 0.02), mk(0.17, 0.02, 0.15, accent, 0.1, 0.12, 0.02))
    this.modelWhole = model
    this.scene.add(model)
    const broken = new THREE.Group()
    broken.add(mk(0.42, 0.03, 0.3, base, 0, 0.02, 0, 0.05), mk(0.09, 0.17, 0.09, base, 0.3, 0.05, 0.2, 1.4), mk(0.09, 0.13, 0.09, base, -0.34, 0.05, -0.15, 1.7), mk(0.11, 0.05, 0.11, accent, 0.55, 0.03, -0.2, 0.3), mk(0.16, 0.1, 0.14, base, 0.1, 0.07, 0.02), mk(0.17, 0.02, 0.15, accent, -0.2, 0.02, 0.36, 0.2))
    broken.position.set(36.5, 0.09, 14.6)
    broken.visible = false
    this.modelBroken = broken
    this.scene.add(broken)
  }
  private modelWhole!: THREE.Group
  private modelBroken!: THREE.Group

  private buildExtras() {
    const r = tex.rng(404)
    const pick = <T,>(l: T[]) => l[Math.floor(r() * l.length)]
    const look = (adult: boolean): Look => ({
      height: adult ? 1.62 + r() * 0.2 : 1.45 + r() * 0.22,
      skin: pick(SKINS), hair: pick(HAIRS), hairStyle: pick(STYLES), top: pick(TOPS), bottom: pick(BOTTOMS),
      shoes: pick(['#f1e8da', '#22201e', '#3a2f2a']), iris: pick(['#4a2e1c', '#3d5a3a', '#4a6a8a', '#2a1a10']),
      skirt: r() > 0.8, glasses: r() > 0.8, backpack: adult ? undefined : pick(TOPS),
    })
    const stand = (x: number, z: number, face: number, anim: Anim, adult = false) => {
      const fig = new Figure(look(adult), r() * 50, null, 0)
      fig.place(x, z, face)
      fig.anim = anim
      fig.emo = anim === 'talk' || anim === 'laugh' ? 'happy' : 'neutral'
      this.scene.add(fig.root)
      this.extras.push({ fig, leg: 0, speed: 0 })
    }
    const walk = (path: [number, number][], speed: number, adult = true) => {
      const fig = new Figure(look(adult), r() * 50, null, 0)
      fig.place(path[0][0], path[0][1], 0)
      this.scene.add(fig.root)
      this.extras.push({ fig, path, leg: 0, speed })
    }
    walk([[6.4, -120], [6.4, -30], [6.4, -120]], 1.35)
    walk([[-6.4, 40], [-6.4, -118], [-6.4, 40]], 1.25)
    walk([[6.4, 62], [6.4, 72], [6.4, 62], [6.4, 48], [6.4, 62]], 1.2)
    walk([[-6.4, 118], [-6.4, 60], [-6.4, 118]], 1.4)
    walk([[-12, 66], [-50, 69], [-54, 104], [-14, 108]], 1.3)
    walk([[-52, 100], [-16, 96], [-20, 66], [-50, 68]], 1.15, false)
    walk([[12.5, 21.5], [28, 21.5], [29, 40.5], [12.5, 40.5]], 1.5, false)
    walk([[18, 70], [18, 122], [18, 70]], 1.25)
    walk([[60, 88.6], [22, 67.7], [60, 88.6]], 2.9)
    stand(-46.15, 72.72, Math.PI / 2, 'sit', true)
    stand(-44.25, 72.72, -Math.PI / 2, 'sit', true)
    stand(-38.35, 72.72, -Math.PI / 2, 'sitPhone', true)
    stand(-48, 97, 1.1, 'talk', true)
    stand(-46.8, 97.6, -2, 'listen', true)
    stand(17, 26.6, 1.1, 'talk')
    stand(18.2, 27.2, -2, 'laugh')
    stand(16.4, 35.5, 0.4, 'idle')
    stand(15, -2.4, 1.1, 'listen')
    stand(16.2, -1.8, -2, 'talk')
    stand(20, 84, Math.PI, 'sitPhone', true)
    stand(-5.8, -104, 0, 'talk', true)
    stand(-5.8, -102.6, Math.PI, 'listen', true)
    stand(21.5, 9.6, -1.2, 'idle')
    stand(22.4, 8.6, 2.2, 'talk')
  }

  /** Put the cast where the current stop says they are. */
  private stage(instant = false) {
    const s = store.get()
    const id: StopId = STOPS[this.stopIdx].id
    const stage = STAGES[id]
    if (s.mode === 'city') return
    this.modelWhole.visible = id === 'arrival' || id === 'street' || id === 'gate'
    this.modelBroken.visible = id === 'steps'
    if (!stage) return
    const side = s.perspective === 'observer' ? null : s.perspective
    const spots = { ...stage.base, ...(side ? stage.side?.[side] : null) } as Record<CharId, Spot>
    for (const cid of CHAR_IDS) {
      const spot = spots[cid]
      const fig = this.cast[cid]
      let face: number
      if (typeof spot.face === 'number') face = spot.face
      else {
        const to = typeof spot.face === 'string' ? spots[spot.face].at : spot.face
        face = Math.atan2(to[0] - spot.at[0], to[1] - spot.at[1])
      }
      const d = Math.hypot(spot.at[0] - fig.position.x, spot.at[1] - fig.position.z)
      if (instant || d > 30 || d < 0.3) {
        fig.place(spot.at[0], spot.at[1], face)
        fig.anim = spot.anim
      } else {
        fig.anim = 'idle'
        fig.walkTo(spot.at[0], spot.at[1], face, spot.anim, THREE.MathUtils.clamp(d / 3, 1.5, 5.5))
      }
      fig.emo = spot.emo ?? 'neutral'
    }
    this.stagedFor = `${id}|${side}`
  }

  private applyCue(cue: Cue) {
    for (const key in cue) {
      const id = key as CharId
      const c = cue[id]!
      const fig = this.cast[id]
      if (c.at) fig.walkTo(c.at[0], c.at[1], this.faceTowardsOthers(id, c.at), (c.anim ?? fig.anim) as Anim, 1.7)
      fig.set(c.emo, c.at ? undefined : c.anim)
    }
  }

  private faceTowardsOthers(id: CharId, at: [number, number]) {
    const other = this.cast[id === 'maya' ? 'leo' : 'maya']
    if (id === 'okafor') return -Math.PI / 2
    return Math.atan2(other.position.x - at[0], other.position.z - at[1])
  }

  /* --------------------------------------------------------------- input */

  private wire() {
    const on = <K extends keyof WindowEventMap>(target: Window | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn as EventListener, opts)
      this.cleanups.push(() => target.removeEventListener(type, fn as EventListener, opts))
    }
    on(window, 'resize', () => this.resize())
    let touchY: number | null = null
    on(this.canvas, 'touchstart', (e) => { touchY = e.touches[0].clientY }, { passive: true })
    on(this.canvas, 'touchmove', (e) => {
      if (touchY === null) return
      const y = e.touches[0].clientY
      this.nudge((touchY - y) * 0.0007)
      touchY = y
      e.preventDefault()
    }, { passive: false })
    on(this.canvas, 'pointermove', (e) => {
      const b = this.canvas.getBoundingClientRect()
      this.pointer.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1)
      this.pointerPx.set(e.clientX, e.clientY)
    })
    on(this.canvas, 'pointerleave', () => this.pointerPx.set(-1, -1))
    on(this.canvas, 'click', () => {
      if (this.hover?.name && this.interactive()) startTalk(this.hover.name as CharId)
    })

    director.cue = (cue) => this.applyCue(cue)
    director.speak = (id) => {
      this.speaker = id
      for (const c of CHAR_IDS) this.cast[c].speaking = c === id
    }
    director.focus = (ids) => {
      this.focusIds = ids
    }
    director.goStop = (i, instant) => {
      this.target = STOP_Q[THREE.MathUtils.clamp(i, 0, STOPS.length - 1)]
      this.lastInput = this.time
      if (instant || store.get().reduced) {
        this.q = this.target
        this.v = 0
        this.stopIdx = THREE.MathUtils.clamp(i, 0, STOPS.length - 1)
        store.set({ stop: this.stopIdx, arrived: true, progress: this.q })
        if (!store.get().scene) this.stage(true)
      }
    }
    director.nudge = (amount) => this.nudge(amount)
    director.restage = (instant) => this.stage(instant)
  }

  private interactive() {
    const s = store.get()
    return s.mode === 'tour' && s.started && !s.scene && !s.panel && !s.paused
  }

  private nudge(amount: number) {
    if (store.get().mode === 'city') {
      if (!store.get().live && !store.get().panel) this.roam?.zoom(amount)
      return
    }
    if (!this.interactive()) return
    this.target = clamp01(this.target + amount)
    this.lastInput = this.time
  }

  private setHover(fig: Actor | null) {
    if (this.hover === fig) return
    if (this.hover) this.hover.highlighted = false
    this.hover = fig
    if (fig) fig.highlighted = true
    this.canvas.style.cursor = fig ? 'pointer' : ''
    store.set({ hover: (fig?.name as CharId | undefined) ?? null })
  }

  private onStore() {
    const s = store.get()
    if (s.mode !== this.lastMode) {
      this.lastMode = s.mode
      this.modelWhole.visible = this.modelBroken.visible = false
      if (s.mode === 'tour') this.stage(true)
      return
    }
    if (s.mode === 'city') return
    const key = `${STOPS[this.stopIdx].id}|${s.perspective === 'observer' ? null : s.perspective}`
    if (key !== this.stagedFor && !s.scene) this.stage()
  }

  private lastMode: 'tour' | 'city' = 'tour'

  private resize() {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    this.renderer.setSize(w, h, false)
    this.composer?.setSize(w, h)
    this.sizeAo(w, h)
    this.camera.aspect = w / h
    // a tall phone screen needs a wider lens to keep people in frame
    this.camera.fov = w / h < 0.8 ? 66 : w / h < 1.2 ? 56 : 46
    this.camera.updateProjectionMatrix()
  }

  /* --------------------------------------------------------------- frame */

  private lightAt(q: number, out: Light): Light {
    let i = 0
    while (i < STOP_Q.length - 2 && q > STOP_Q[i + 1]) i++
    const a = LIGHTS[STOPS[i].id]
    const b = LIGHTS[STOPS[i + 1].id]
    const k = smooth(clamp01((q - STOP_Q[i]) / (STOP_Q[i + 1] - STOP_Q[i])))
    const num = (x: number, y: number) => x + (y - x) * k
    let daz = b.az - a.az
    if (daz > 180) daz -= 360
    if (daz < -180) daz += 360
    out.az = a.az + daz * k
    out.el = num(a.el, b.el)
    out.sunI = num(a.sunI, b.sunI)
    out.hemiI = num(a.hemiI, b.hemiI)
    out.fogNear = num(a.fogNear, b.fogNear)
    out.fogFar = num(a.fogFar, b.fogFar)
    out.dusk = num(a.dusk, b.dusk)
    this.cA.set(a.sun).lerp(this.cB.set(b.sun), k)
    this.sun.color.copy(this.cA)
    ;(this.sky.uniforms.sunCol.value as THREE.Color).copy(this.cA)
    ;(this.sky.uniforms.top.value as THREE.Color).set(a.top).lerp(this.cB.set(b.top), k)
    ;(this.sky.uniforms.horizon.value as THREE.Color).set(a.horizon).lerp(this.cB.set(b.horizon), k)
    this.fog.color.copy(this.sky.uniforms.horizon.value as THREE.Color)
    this.hemi.color.set(a.hemiSky).lerp(this.cB.set(b.hemiSky), k)
    this.hemi.groundColor.set(a.hemiGround).lerp(this.cB.set(b.hemiGround), k)
    return out
  }
  private cA = new THREE.Color()
  private cB = new THREE.Color()
  private light = { ...LIGHTS.arrival }

  /** Curve parameter for a scroll position: waypoints are evenly spaced on the curve. */
  private curveT(q: number) {
    let i = 0
    while (i < WAY_Q.length - 2 && q > WAY_Q[i + 1]) i++
    const k = clamp01((q - WAY_Q[i]) / (WAY_Q[i + 1] - WAY_Q[i]))
    return (i + k) / (ROUTE.length - 1)
  }

  private loop = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    const raw = Math.min(this.clock.getDelta(), 0.1)
    const s = store.get()
    const dt = s.paused ? 0 : raw
    this.time += dt
    const t = this.time

    // settle on a stop when the visitor rests close to one
    if (t - this.lastInput > 0.7) {
      const near = STOP_Q.reduce((best, sq) => (Math.abs(sq - this.target) < Math.abs(best - this.target) ? sq : best), STOP_Q[0])
      if (Math.abs(near - this.target) < 0.022) this.target += (near - this.target) * Math.min(1, dt * 3)
    }
    // ease towards the target, but never faster than a drone could fly: a jump
    // between stops becomes a flight of a few seconds, not a cut
    const wantV = THREE.MathUtils.clamp((this.target - this.q) * 2.4, -0.05, 0.05)
    this.v += (wantV - this.v) * (1 - Math.exp(-dt * 5))
    this.q = clamp01(this.q + this.v * dt)
    let idx = 0
    STOP_Q.forEach((sq, i) => {
      if (Math.abs(sq - this.q) < Math.abs(STOP_Q[idx] - this.q)) idx = i
    })
    if (idx !== this.stopIdx) {
      this.stopIdx = idx
      if (!s.scene) this.stage()
    }
    const arrived = Math.abs(STOP_Q[idx] - this.q) < 0.014
    if (s.stop !== idx || s.arrived !== arrived || Math.abs(s.progress - this.q) > 0.004) store.set({ stop: idx, arrived, progress: this.q })

    // light and sky for this point of the day
    const city = s.mode === 'city' && !!this.roam
    // the living city is at midday, or, when the visitor asks for it, the day runs on to the evening
    const noon = STOP_Q[4] + 0.01
    const evening = STOP_Q[STOP_Q.length - 1]
    if (this.cityQ < 0) this.cityQ = noon
    const wantQ = s.night ? evening : noon
    this.cityQ += THREE.MathUtils.clamp(wantQ - this.cityQ, -raw * (evening - noon) / 5, raw * (evening - noon) / 5)
    const L = this.lightAt(city ? this.cityQ : this.q, this.light)
    const az = THREE.MathUtils.degToRad(L.az)
    const photoSky = this.useSky(city && this.cityQ < noon + 0.004, az)
    const el = THREE.MathUtils.degToRad(photoSky ? SKY_SUN.elevation : L.el)
    const sunDir = this.tmpA.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
    ;(this.sky.uniforms.sunDir.value as THREE.Vector3).copy(sunDir)
    this.sun.intensity = L.sunI
    this.hemi.intensity = L.hemiI * 0.72
    if (photoSky) this.fog.color.set(SKY_HAZE)
    else this.refreshEnvironment(city ? 9 + this.cityQ : this.q)
    // close-up story shots need a tighter search than the open town, or the effect gets slow
    if (this.ao && this.aoWide !== city) {
      this.aoWide = city
      this.ao.updateGtaoMaterial({ radius: city ? 0.7 : 0.22 })
    }
    this.fog.near = L.fogNear
    this.fog.far = L.fogFar
    for (const c of this.clouds) {
      const a = c.userData.a + t * 0.004
      c.position.x = Math.cos(a) * c.userData.rad
      c.position.z = Math.sin(a) * c.userData.rad
      ;(c.material as THREE.SpriteMaterial).color.copy(this.sky.uniforms.horizon.value as THREE.Color).lerp(this.cB.set('#ffffff'), 0.55)
    }

    // drone camera
    const ct = this.curveT(this.q)
    this.posCurve.getPoint(ct, this.camPos)
    this.lookCurve.getPoint(ct, this.camLook)
    if (!s.reduced) {
      this.camPos.y += Math.sin(t * 0.9) * 0.07
      this.camPos.x += Math.sin(t * 0.53) * 0.05
    }

    // close shot on whoever is speaking
    const wantShot = this.focusIds ? 1 : 0
    this.shotW += (wantShot - this.shotW) * (1 - Math.exp(-raw * 3.2))
    if (this.focusIds) {
      const subject = this.cast[this.speaker && this.focusIds.includes(this.speaker) ? this.speaker : this.focusIds[0]]
      const head = this.tmpB.set(subject.position.x, subject.headHeight, subject.position.z)
      // stand in front of the subject, a little to the side the drone is already on
      const ry = subject.root.rotation.y
      const dir = this.tmpC.set(Math.sin(ry), 0, Math.cos(ry))
      const toDrone = this.tmpD.copy(this.camPos).sub(head)
      const side = dir.x * toDrone.z - dir.z * toDrone.x > 0 ? -1 : 1
      dir.applyAxisAngle(THREE.Object3D.DEFAULT_UP, side * 0.5)
      const narrow = this.camera.aspect < 0.9
      const wantPos = this.tmpD.copy(head).addScaledVector(dir, narrow ? 2.9 : 3.3)
      wantPos.y = Math.max(1.25, head.y + 0.22)
      // aim below the face so the head sits in the upper half, clear of the dialogue panel
      const lookAt = this.tmpE.copy(head)
      lookAt.y -= narrow ? 0.7 : 0.5
      const k = 1 - Math.exp(-raw * 2.4)
      if (this.shotW < 0.05) {
        this.shotPos.copy(wantPos)
        this.shotLook.copy(lookAt)
      } else {
        this.shotPos.lerp(wantPos, k)
        this.shotLook.lerp(lookAt, k)
      }
    }
    const w = smooth(this.shotW)
    if (!city) {
      this.camera.position.copy(this.camPos).lerp(this.shotPos, w)
      this.tmpB.copy(this.camLook).lerp(this.shotLook, w)
      this.camera.lookAt(this.tmpB)
    }
    if (!s.reduced && !city) {
      this.camera.rotateY(-this.pointer.x * 0.045 * (1 - w * 0.6))
      this.camera.rotateX(this.pointer.y * 0.03 * (1 - w * 0.6))
    }

    // sun follows the action so shadows stay sharp where the drone is looking
    const focus = city ? this.tmpC.copy(this.roam!.focus) : this.tmpC.copy(this.camLook).lerp(this.shotLook, w)
    const spread = THREE.MathUtils.clamp(this.camera.position.y * 1.25, city ? 26 : 30, 150)
    const sc = this.sun.shadow.camera
    if (Math.abs(sc.right - spread) > 4) {
      sc.left = sc.bottom = -spread
      sc.right = sc.top = spread
      sc.updateProjectionMatrix()
    }
    this.sun.target.position.copy(focus).setY(0)
    this.sun.position.copy(this.sun.target.position).addScaledVector(sunDir, 200)

    // people
    const camP = this.camera.position
    const inScene = !!s.scene
    for (const id of city ? [] : CHAR_IDS) {
      const fig = this.cast[id]
      const d = fig.position.distanceTo(camP)
      fig.root.visible = true
      fig.ringAllowed = !inScene && s.started && d < 45
      if (inScene && this.focusIds?.includes(id)) {
        const sp = this.speaker && this.speaker !== id ? this.cast[this.speaker] : null
        fig.gazeAt = sp ? this.tmpD.set(sp.position.x, sp.headHeight, sp.position.z).clone() : null
      } else if (d < 9 && !inScene) fig.gazeAt = camP
      else fig.gazeAt = null
      fig.update(dt, t, d < 60)
    }
    const maya = this.cast.maya
    this.roam?.update(dt, raw, t, camP)
    if (this.modelWhole.visible) {
      this.modelWhole.position.set(maya.position.x + Math.sin(maya.root.rotation.y) * 0.3, 1.02 * (maya.look.height / 1.7), maya.position.z + Math.cos(maya.root.rotation.y) * 0.3)
      this.modelWhole.rotation.y = maya.root.rotation.y
    }
    for (const e of this.extras) {
      if (e.path && !e.fig.walking) {
        e.leg = (e.leg + 1) % e.path.length
        const [x, z] = e.path[e.leg]
        e.fig.walkTo(x, z, 0, 'idle', e.speed)
      }
      const d = e.fig.position.distanceTo(camP)
      e.fig.root.visible = d < 260
      if (d < 260) e.fig.update(dt, t, d < 30)
    }

    this.city.update(t, dt, L.dusk)
    const last = [...s.events].reverse().find((e) => e.kind !== 'spread')
    this.future.update(t, dt, L.dusk, city ? this.roam!.focus : camP, { meter: meter(s).value, headline: last?.text ?? 'A quiet day so far. Nothing has been recorded.' })
    this.lens?.update(t, raw, s, city)
    this.pick()
    // contact shadows in the open city only: in the story's close-ups they halve the frame rate
    if (this.composer && store.get().mode === 'city') this.composer.render()
    else this.renderer.render(this.scene, this.camera)
    this.placeLabels(inScene || !s.started || !!s.panel || s.mode === 'city')

    // if this computer struggles, trade sharpness for smoothness (once)
    if (raw > 0.036) this.slow += raw
    else this.slow = Math.max(0, this.slow - raw * 0.5)
    if (this.slow > 3 && this.composer) {
      this.composer.dispose()
      this.composer = null
      this.ao = null
      this.slow = 0
    } else if (this.slow > 3 && this.renderer.getPixelRatio() > 1) {
      this.renderer.setPixelRatio(1)
      this.sun.shadow.mapSize.set(1024, 1024)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
      this.slow = 0
    }
  }
  private tmpA = new THREE.Vector3()
  private tmpB = new THREE.Vector3()
  private tmpC = new THREE.Vector3()
  private tmpD = new THREE.Vector3()
  private tmpE = new THREE.Vector3()

  private pick() {
    if (this.pointerPx.x < 0 || !this.interactive()) {
      if (this.pointerPx.x < 0 && this.hover && document.activeElement?.className !== 'tag') this.setHover(null)
      return
    }
    // a label under the pointer handles its own hover
    const el = document.elementFromPoint(this.pointerPx.x, this.pointerPx.y)
    if (el && el !== this.canvas) return
    this.ray.setFromCamera(this.pointer, this.camera)
    const hits = this.ray.intersectObjects(CHAR_IDS.map((id) => this.cast[id].hit!), false)
    const fig = hits.length && hits[0].distance < 60 ? (hits[0].object.userData.figure as Actor) : null
    this.setHover(fig)
  }

  private placeLabels(hidden: boolean) {
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    for (const id of CHAR_IDS) {
      const el = this.labels.get(id)!
      const fig = this.cast[id]
      const p = this.tmpA.set(fig.position.x, fig.headHeight + 0.42, fig.position.z)
      const d = p.distanceTo(this.camera.position)
      p.project(this.camera)
      const show = !hidden && d < 42 && p.z < 1 && Math.abs(p.x) < 0.96 && p.y > -0.7 && p.y < 0.86
      if (!show) {
        if (el.style.display !== 'none') el.style.display = 'none'
        continue
      }
      el.style.display = ''
      el.style.transform = `translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px) translate(-50%, -100%)`
      el.classList.toggle('is-hover', this.hover === fig)
      el.classList.toggle('is-far', d > 20)
    }
  }

  /* ----------------------------------------------------------- utilities */

  /** For the automated walkthrough: where things are right now. */
  debug() {
    return {
      q: this.q,
      target: this.target,
      camera: this.camera.position.toArray(),
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      roam: this.roam?.debug() ?? null,
      lens: this.lens?.debug() ?? null,
      eta: this.future.eta(),
      dusk: this.light.dusk,
      cast: Object.fromEntries(CHAR_IDS.map((id) => {
        const f = this.cast[id]
        // where the middle of the body is on screen, in pixels
        const p = new THREE.Vector3(f.position.x, f.headHeight * 0.62, f.position.z).project(this.camera)
        const screen = [((p.x + 1) / 2) * this.canvas.clientWidth, ((1 - p.y) / 2) * this.canvas.clientHeight]
        return [id, { x: f.position.x, z: f.position.z, anim: f.anim, emo: f.emo, walking: f.walking, screen }]
      })),
    }
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.unsub()
    this.cleanups.forEach((f) => f())
    this.labels.forEach((el) => el.remove())
    this.roam?.dispose()
    this.lens?.dispose()
    this.renderer.dispose()
  }
}
