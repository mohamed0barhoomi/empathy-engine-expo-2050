/**
 * Photographed materials and sky (Poly Haven, CC0; see public/town/CREDITS.md).
 *
 * They are loaded once before the town is built. If any of them fails to load
 * (offline copy without the folder, old browser), the town falls back to the
 * textures painted by code in textures.ts and the painted sky.
 */
import * as THREE from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'

const BASE = 'town/'
const MATERIALS = [
  'asphalt_02', 'concrete_pavement', 'floor_pavement', 'painted_plaster_wall', 'brick_wall_001',
  'clay_roof_tiles_02', 'grey_roof_tiles_02', 'leafy_grass', 'bark_brown_02', 'oak_wood_planks',
] as const
export type PhotoName = (typeof MATERIALS)[number]
export type PhotoKind = 'diff' | 'nor' | 'rough'

const images = new Map<string, HTMLImageElement>()
let sky: THREE.DataTexture | null = null

/** Where the sun sits in the sky picture (measured by scripts/convert-town.py). */
export const SKY_SUN = { u: 0.5947, elevation: 48 }

function image(file: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image()
    im.onload = () => resolve(im)
    im.onerror = () => reject(new Error(file))
    im.src = BASE + file
  })
}

export async function loadTown(): Promise<boolean> {
  if (new URLSearchParams(location.search).get('photo') === '0') return false
  try {
    const jobs: Promise<void>[] = []
    for (const m of MATERIALS) for (const k of ['diff', 'nor', 'rough'] as const) jobs.push(image(`${m}_${k}.webp`).then((im) => void images.set(`${m}_${k}`, im)))
    jobs.push(new HDRLoader().setDataType(THREE.FloatType).loadAsync(`${BASE}sky_2k.hdr`).then((t) => {
      // the sun disc is thousands of times brighter than the sky; the sun is a separate lamp
      // in the scene, so it is capped here or everything would be lit by it twice
      const d = t.image.data as Float32Array
      for (let i = 0; i < d.length; i++) if (d[i] > 14) d[i] = 14
      t.mapping = THREE.EquirectangularReflectionMapping
      t.needsUpdate = true
      sky = t
    }))
    await Promise.all(jobs)
    return true
  } catch (e) {
    console.warn('Photo materials not loaded; using the painted ones.', e)
    images.clear()
    sky = null
    return false
  }
}

export const photo = (name: PhotoName, kind: PhotoKind = 'diff') => images.get(`${name}_${kind}`) ?? null
export const skyPhoto = () => sky
