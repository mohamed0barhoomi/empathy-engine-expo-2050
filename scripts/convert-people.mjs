/**
 * One-off asset preparation (already run; the results are in public/people).
 *
 *   node scripts/convert-people.mjs <folder with the Rocketbox download>
 *
 * Source: Microsoft Rocketbox Avatar Library (MIT licence),
 * https://github.com/microsoft/Microsoft-Rocketbox
 *
 * The originals are FBX files with 175 face shapes each and 12 MB textures.
 * This script keeps what the town needs and writes a compact form the browser
 * loads quickly:
 *   public/people/<Avatar>.json + .bin   mesh, skeleton, 20 face shapes
 *   public/people/anims.json + anims.bin motion-captured clips (body bones only)
 * Textures are converted separately (scripts/convert-textures.py).
 */
import fs from 'node:fs'
import path from 'node:path'

globalThis.self = globalThis
globalThis.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, set src(_v) {} }) }
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')
const THREE = await import('three')

const SRC = process.argv[2]
const OUT = path.resolve('public/people')
fs.mkdirSync(OUT, { recursive: true })
const load = (p) => {
  const b = fs.readFileSync(p)
  return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')
}

/** Face shapes kept, by the short name the app uses. */
const MORPHS = {
  blinkL: 'AK_09_EyeBlinkLeft', blinkR: 'AK_10_EyeBlinkRight',
  smileL: 'AK_44_MouthSmileLeft', smileR: 'AK_45_MouthSmileRight',
  frownL: 'AK_30_MouthFrownLeft', frownR: 'AK_31_MouthFrownRight',
  browDownL: 'AK_01_BrowDownLeft', browDownR: 'AK_02_BrowDownRight',
  browInnerUp: 'AK_03_BrowInnerUp', browUpL: 'AK_04_BrowOuterUpLeft', browUpR: 'AK_05_BrowOuterUpRight',
  jawOpen: 'AK_25_JawOpen', wideL: 'AK_21_EyeWideLeft', wideR: 'AK_22_EyeWideRight',
  squintL: 'AK_19_EyeSquintLeft', squintR: 'AK_20_EyeSquintRight',
  funnel: 'AK_32_MouthFunnel', press: 'AK_36_MouthPressLeft', pressR: 'AK_37_MouthPressRight',
  sneer: 'AK_50_NoseSneerLeft', sneerR: 'AK_51_NoseSneerRight',
  stretchL: 'AK_46_MouthStretchLeft', stretchR: 'AK_47_MouthStretchRight',
  lookDownL: 'AK_11_EyeLookDownLeft', lookDownR: 'AK_12_EyeLookDownRight',
  cheek: 'AU_06_CheekRaiser', vO: 'AA_VI_13_O', vE: 'AA_VI_11_E', vPP: 'AA_VI_01_PP',
}

function convertAvatar(name) {
  const root = load(path.join(SRC, 'raw', name, `${name}_facial.fbx`))
  let mesh = null
  root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o })
  root.updateMatrixWorld(true)
  const g = mesh.geometry
  const chunks = []
  let offset = 0
  const put = (arr) => {
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength)
    const pad = (4 - (buf.length % 4)) % 4
    const at = offset
    chunks.push(buf, Buffer.alloc(pad))
    offset += buf.length + pad
    return [at, arr.length]
  }
  const n = g.attributes.position.count
  const head = { name, vertices: n }
  head.position = put(new Float32Array(g.attributes.position.array))
  head.normal = put(new Float32Array(g.attributes.normal.array))
  head.uv = put(new Float32Array(g.attributes.uv.array))
  head.skinIndex = put(new Uint8Array(g.attributes.skinIndex.array))
  head.skinWeight = put(new Float32Array(g.attributes.skinWeight.array))
  head.groups = g.groups.map((x) => [x.start, x.count, x.materialIndex])
  head.materials = [].concat(mesh.material).map((m) => m.name)
  // face shapes, stored sparsely: only the vertices that move
  head.morphs = {}
  const dict = mesh.morphTargetDictionary
  for (const [short, long] of Object.entries(MORPHS)) {
    const key = Object.keys(dict).find((k) => k.endsWith(long))
    if (!key) continue
    const m = g.morphAttributes.position[dict[key]]
    const rel = g.morphTargetsRelative
    const idx = []
    const del = []
    for (let i = 0; i < n; i++) {
      let dx = m.getX(i), dy = m.getY(i), dz = m.getZ(i)
      if (!rel) { dx -= g.attributes.position.getX(i); dy -= g.attributes.position.getY(i); dz -= g.attributes.position.getZ(i) }
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0.004) { idx.push(i); del.push(dx, dy, dz) }
    }
    head.morphs[short] = { index: put(new Uint32Array(idx)), delta: put(new Float32Array(del)) }
  }
  // skeleton
  // the skinned bones first, then any parents above them (the Bip01 root is not a skin bone)
  const bones = [...mesh.skeleton.bones]
  head.skinBones = bones.length
  for (let i = 0; i < bones.length; i++) {
    const par = bones[i].parent
    if (par && par.isBone && !bones.includes(par)) bones.push(par)
  }
  head.bones = bones.map((b) => ({ name: b.name, parent: bones.indexOf(b.parent), p: b.position.toArray(), q: b.quaternion.toArray(), s: b.scale.toArray() }))
  head.inverses = put(new Float32Array(mesh.skeleton.boneInverses.flatMap((m) => m.toArray())))
  head.bindMatrix = mesh.bindMatrix.toArray()
  // transform of the armature root relative to the file root (usually identity)
  const top = bones.find((b) => !bones.includes(b.parent))
  head.rootMatrix = top.parent ? top.parent.matrixWorld.toArray() : new THREE.Matrix4().toArray()
  head.meshMatrix = mesh.matrixWorld.toArray()
  const box = new THREE.Box3().setFromBufferAttribute(g.attributes.position).applyMatrix4(mesh.matrixWorld)
  head.height = box.max.y
  fs.writeFileSync(path.join(OUT, `${name}.bin`), Buffer.concat(chunks))
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(head))
  console.log(name, 'verts', n, 'morphs', Object.keys(head.morphs).length, 'height', box.max.y.toFixed(0), 'bin', (offset / 1e6).toFixed(1) + 'MB')
}

const FACE = /Eye|Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Cheek|Eyebrow|Nose|Footsteps/
function convertAnims() {
  const dir = path.join(SRC, 'anim')
  const index = []
  const chunks = []
  let offset = 0
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.fbx')).sort()) {
    const root = load(path.join(dir, f))
    const clip = root.animations[0]
    if (!clip) { console.log('no clip', f); continue }
    const fps = 30
    const frames = Math.max(2, Math.round(clip.duration * fps) + 1)
    const tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion') && !FACE.test(t.name))
    const names = tracks.map((t) => t.name.replace('.quaternion', ''))
    const q = new Int16Array(frames * tracks.length * 4)
    const tmp = new THREE.Quaternion()
    tracks.forEach((t, ti) => {
      const interp = t.createInterpolant()
      for (let fr = 0; fr < frames; fr++) {
        const v = interp.evaluate(Math.min(clip.duration, fr / fps))
        tmp.set(v[0], v[1], v[2], v[3]).normalize()
        const o = (fr * tracks.length + ti) * 4
        q[o] = Math.round(tmp.x * 32767); q[o + 1] = Math.round(tmp.y * 32767); q[o + 2] = Math.round(tmp.z * 32767); q[o + 3] = Math.round(tmp.w * 32767)
      }
    })
    // root position, with the forward travel removed so the clip plays on the spot
    const pt = clip.tracks.find((t) => t.name === 'Bip01.position')
    const pos = new Float32Array(frames * 3)
    let travel = 0
    if (pt) {
      const interp = pt.createInterpolant()
      const a = Array.from(interp.evaluate(0))
      const b = Array.from(interp.evaluate(clip.duration))
      travel = Math.hypot(b[0] - a[0], b[2] - a[2])
      const moving = travel > 25
      for (let fr = 0; fr < frames; fr++) {
        const k = fr / (frames - 1)
        const v = interp.evaluate(Math.min(clip.duration, fr / fps))
        pos[fr * 3] = v[0] - a[0] - (moving ? (b[0] - a[0]) * k : 0)
        pos[fr * 3 + 1] = v[1]
        pos[fr * 3 + 2] = v[2] - a[2] - (moving ? (b[2] - a[2]) * k : 0)
      }
      if (!moving) travel = 0
    }
    const push = (arr) => { const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const pad = (4 - (buf.length % 4)) % 4; const at = offset; chunks.push(buf, Buffer.alloc(pad)); offset += buf.length + pad; return at }
    index.push({ name: f.replace('.fbx', ''), fps, frames, duration: (frames - 1) / fps, bones: names, quat: push(q), pos: push(pos), speed: travel / 100 / clip.duration })
    console.log(f, clip.duration.toFixed(1) + 's', 'bones', names.length, 'speed', (travel / 100 / clip.duration).toFixed(2))
  }
  fs.writeFileSync(path.join(OUT, 'anims.bin'), Buffer.concat(chunks))
  fs.writeFileSync(path.join(OUT, 'anims.json'), JSON.stringify(index))
  console.log('anims', index.length, (offset / 1e6).toFixed(1) + 'MB')
}

const what = process.argv[3] ?? 'all'
if (what !== 'avatars') convertAnims()
if (what !== 'anims') for (const d of fs.readdirSync(path.join(SRC, 'raw'))) {
  if (fs.existsSync(path.join(SRC, 'raw', d, `${d}_facial.fbx`))) convertAvatar(d)
}
