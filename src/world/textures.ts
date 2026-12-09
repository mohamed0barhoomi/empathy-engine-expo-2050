/**
 * Every texture in the town is put together here on a canvas at start-up.
 * Where a photographed material was loaded (photo.ts) it is the base layer, and
 * the windows, road markings and signs are painted on top of it. Without the
 * photos everything is painted by code, as before.
 */
import * as THREE from 'three'
import { photo, type PhotoName } from './photo.ts'

type Ctx = CanvasRenderingContext2D

/** Small repeatable random generator, so the town looks the same on every visit. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!]
}

function finish(c: HTMLCanvasElement, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const means = new Map<HTMLImageElement, number>()
/** Average brightness of a photo, 0 to 1. */
function mean(img: HTMLImageElement) {
  let m = means.get(img)
  if (m === undefined) {
    const [, x] = canvas(8, 8)
    x.drawImage(img, 0, 0, 8, 8)
    const d = x.getImageData(0, 0, 8, 8).data
    let s = 0
    for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11
    m = Math.max(0.05, s / 64 / 255)
    means.set(img, m)
  }
  return m
}

/** Fill a canvas with a photo repeated nx by ny. With a tint, the photo keeps its detail and the tint gives the colour. */
function tile(ctx: Ctx, img: HTMLImageElement, w: number, h: number, nx: number, ny: number, tint?: string, level = 0.92) {
  ctx.save()
  if (tint) ctx.filter = `brightness(${(level / mean(img)).toFixed(3)}) saturate(0.35)`
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) ctx.drawImage(img, (i * w) / nx, (j * h) / ny, w / nx + 0.5, h / ny + 0.5)
  ctx.filter = 'none'
  if (tint) {
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}

const reliefCache = new Map<string, { normal: THREE.Texture | null; rough: THREE.Texture | null }>()
/**
 * The relief (normal) and shininess (roughness) maps that go with a colour map.
 * They are attached to the colour texture, and the town's materials pick them up.
 * `flat` paints over the parts that are not that material (windows in a wall).
 */
function relief(map: THREE.Texture, name: PhotoName, key: string, w: number, h: number, nx: number, ny: number, flat?: (n: Ctx, r: Ctx) => void) {
  let got = reliefCache.get(key)
  if (!got) {
    const ni = photo(name, 'nor')
    const ri = photo(name, 'rough')
    const [nc, nctx] = canvas(w, h)
    const [rc, rctx] = canvas(w, h)
    if (ni) tile(nctx, ni, w, h, nx, ny)
    if (ri) tile(rctx, ri, w, h, nx, ny)
    flat?.(nctx, rctx)
    got = { normal: ni ? finish(nc, true, false) : null, rough: ri ? finish(rc, true, false) : null }
    reliefCache.set(key, got)
  }
  // each colour map has its own repeat; the relief must follow it
  const follow = (t: THREE.Texture | null) => {
    if (!t) return null
    const c = t.clone()
    c.repeat = map.repeat
    c.offset = map.offset
    c.wrapS = map.wrapS
    c.wrapT = map.wrapT
    c.needsUpdate = true
    return c
  }
  map.userData.normal = follow(got.normal)
  map.userData.rough = follow(got.rough)
  return map
}

/** Scatter soft specks so flat colours look like a material. */
function grain(ctx: Ctx, w: number, h: number, r: () => number, amount: number, dark = '0,0,0', light = '255,255,255') {
  for (let i = 0; i < amount; i++) {
    const a = r() * 0.07
    ctx.fillStyle = `rgba(${r() > 0.5 ? dark : light},${a})`
    const s = 1 + r() * 3
    ctx.fillRect(r() * w, r() * h, s, s)
  }
}

export interface FacadeStyle {
  wall: string
  trim: string
  shutter: string | null
  brick?: boolean
}

/** A 2x2 block of windows that tiles across a wall. Returns the colour map and a night-light map. */
export function facade(style: FacadeStyle, seed: number) {
  const S = 512
  const wallPhoto: PhotoName = style.brick ? 'brick_wall_001' : 'painted_plaster_wall'
  const ph = photo(wallPhoto)
  const K = ph ? 2 : 1
  const N = style.brick ? 3 : 2
  const [c, ctx] = canvas(S * K, S * K)
  const [e, ectx] = canvas(S, S)
  const r = rng(seed)
  if (ph) {
    tile(ctx, ph, S * K, S * K, N, N, style.brick ? undefined : style.wall)
    ctx.scale(K, K)
  } else {
  ctx.fillStyle = style.wall
  ctx.fillRect(0, 0, S, S)
  }
  if (style.brick && !ph) {
    for (let y = 0; y < S; y += 16) {
      for (let x = (y / 16) % 2 ? -16 : 0; x < S; x += 32) {
        ctx.fillStyle = `rgba(${r() > 0.5 ? '70,30,20' : '255,220,190'},${0.04 + r() * 0.1})`
        ctx.fillRect(x + 1, y + 1, 30, 14)
      }
      ctx.fillStyle = 'rgba(240,225,205,0.25)'
      ctx.fillRect(0, y, S, 1.5)
    }
  }
  if (!ph) grain(ctx, S, S, r, 2600)
  ectx.fillStyle = '#000'
  ectx.fillRect(0, 0, S, S)
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const cx = i * 256 + 128
      const cy = j * 256 + 118
      const w = 92
      const h = 132
      // soft dirt streak under the sill
      const g = ctx.createLinearGradient(0, cy + h / 2, 0, cy + h / 2 + 60)
      g.addColorStop(0, 'rgba(60,45,35,0.16)')
      g.addColorStop(1, 'rgba(60,45,35,0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - w / 2, cy + h / 2, w, 60)
      if (style.shutter) {
        ctx.fillStyle = style.shutter
        ctx.fillRect(cx - w / 2 - 30, cy - h / 2, 26, h)
        ctx.fillRect(cx + w / 2 + 4, cy - h / 2, 26, h)
        ctx.fillStyle = 'rgba(0,0,0,0.18)'
        for (let y = cy - h / 2 + 6; y < cy + h / 2; y += 9) {
          ctx.fillRect(cx - w / 2 - 28, y, 22, 2)
          ctx.fillRect(cx + w / 2 + 6, y, 22, 2)
        }
      }
      ctx.fillStyle = style.trim
      ctx.fillRect(cx - w / 2 - 7, cy - h / 2 - 7, w + 14, h + 14)
      ctx.fillRect(cx - w / 2 - 12, cy + h / 2 + 5, w + 24, 9)
      const glass = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)
      glass.addColorStop(0, '#5d7890')
      glass.addColorStop(0.5, '#2d3d4c')
      glass.addColorStop(1, '#44596b')
      ctx.fillStyle = glass
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h)
      ctx.fillStyle = 'rgba(255,255,255,0.16)'
      ctx.beginPath()
      ctx.moveTo(cx - w / 2, cy - h / 2)
      ctx.lineTo(cx - w / 2 + 40, cy - h / 2)
      ctx.lineTo(cx - w / 2, cy - h / 2 + 70)
      ctx.fill()
      ctx.fillStyle = style.trim
      ctx.fillRect(cx - 3, cy - h / 2, 6, h)
      ctx.fillRect(cx - w / 2, cy - 12, w, 5)
      // three of every four windows are lit at dusk, each a slightly different warmth
      if (r() > 0.25) {
        const warm = ectx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2)
        const tint = r() > 0.5 ? '255,196,120' : '255,222,170'
        warm.addColorStop(0, `rgba(${tint},1)`)
        warm.addColorStop(1, `rgba(${tint},0.7)`)
        ectx.fillStyle = warm
        ectx.fillRect(cx - w / 2, cy - h / 2, w, h)
        ectx.fillStyle = '#000'
        ectx.fillRect(cx - 3, cy - h / 2, 6, h)
        ectx.fillRect(cx - w / 2, cy - 12, w, 5)
      }
    }
  }
  const map = finish(c)
  if (ph) {
    relief(map, wallPhoto, `wall-${wallPhoto}`, S, S, N, N, (n, ro) => {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const cx = i * 256 + 128
        const cy = j * 256 + 118
        // frames and shutters are smooth painted wood; the glass is the shiniest thing in the street
        n.fillStyle = '#8080ff'
        ro.fillStyle = '#8a8a8a'
        const x0 = style.shutter ? cx - 46 - 30 : cx - 46 - 12
        n.fillRect(x0, cy - 66 - 7, (cx - x0) * 2, 132 + 21)
        ro.fillRect(x0, cy - 66 - 7, (cx - x0) * 2, 132 + 21)
        ro.fillStyle = '#141414'
        ro.fillRect(cx - 46, cy - 66, 92, 132)
        ro.fillStyle = '#8a8a8a'
        ro.fillRect(cx - 3, cy - 66, 6, 132)
        ro.fillRect(cx - 46, cy - 12, 92, 5)
      }
    })
  }
  return { map, emissive: finish(e, true, true) }
}

export function roofTiles(color: string, seed: number) {
  const col = new THREE.Color(color)
  const kind: PhotoName = col.r > col.b * 1.25 ? 'clay_roof_tiles_02' : 'grey_roof_tiles_02'
  const ph = photo(kind)
  if (ph) {
    const [pc, pctx] = canvas(512, 512)
    tile(pctx, ph, 512, 512, 1, 1, color, 1.05)
    return relief(finish(pc), kind, `roof-${kind}`, 512, 512, 1, 1)
  }
  const S = 256
  const [c, ctx] = canvas(S, S)
  const r = rng(seed)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, S, S)
  for (let y = 0; y < S; y += 16) {
    for (let x = (y / 16) % 2 ? -8 : 0; x < S; x += 16) {
      ctx.fillStyle = `rgba(${r() > 0.5 ? '40,15,5' : '255,200,160'},${0.05 + r() * 0.14})`
      ctx.beginPath()
      ctx.roundRect(x + 1, y + 1, 14, 15, [0, 0, 6, 6])
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)'
    ctx.fillRect(0, y + 14.5, S, 1.5)
  }
  return finish(c)
}

export function asphalt(seed: number, dashes: boolean) {
  const ph = photo('asphalt_02')
  const K = ph ? 2 : 1
  const [c, ctx] = canvas(256 * K, 512 * K)
  const r = rng(seed)
  if (ph) {
    tile(ctx, ph, 256 * K, 512 * K, 2, 4, '#6f6d6a')
    ctx.scale(K, K)
  } else {
  ctx.fillStyle = '#62605d'
  ctx.fillRect(0, 0, 256, 512)
  grain(ctx, 256, 512, r, 5000, '0,0,0', '200,200,200')
  }
  ctx.fillStyle = 'rgba(235,228,210,0.75)'
  ctx.fillRect(10, 0, 5, 512)
  ctx.fillRect(241, 0, 5, 512)
  if (dashes) {
    ctx.fillRect(125.5, 40, 5, 170)
    ctx.fillRect(125.5, 296, 5, 170)
  }
  if (ph) return relief(finish(c), 'asphalt_02', 'asphalt', 512, 1024, 2, 4)
  return finish(c)
}

export function crossing() {
  const ph = photo('asphalt_02')
  const K = ph ? 2 : 1
  const [c, ctx] = canvas(256 * K, 128 * K)
  if (ph) {
    tile(ctx, ph, 256 * K, 128 * K, 2, 1, '#6f6d6a')
    ctx.scale(K, K)
  } else {
  ctx.fillStyle = '#62605d'
  ctx.fillRect(0, 0, 256, 128)
  }
  ctx.fillStyle = 'rgba(238,232,216,0.85)'
  for (let x = 10; x < 256; x += 32) ctx.fillRect(x, 8, 16, 112)
  return finish(c, false)
}

export function paving(base: string, seed: number, kind: PhotoName = 'concrete_pavement') {
  const ph = photo(kind)
  if (ph) {
    const [pc, pctx] = canvas(1024, 1024)
    tile(pctx, ph, 1024, 1024, 2, 2, base, 1)
    return relief(finish(pc), kind, `pave-${kind}`, 1024, 1024, 2, 2)
  }
  const S = 512
  const [c, ctx] = canvas(S, S)
  const r = rng(seed)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, S, S)
  for (let y = 0; y < S; y += 64) {
    for (let x = (y / 64) % 2 ? -64 : 0; x < S; x += 128) {
      ctx.fillStyle = `rgba(${r() > 0.5 ? '60,40,30' : '255,245,225'},${0.03 + r() * 0.09})`
      ctx.fillRect(x + 2, y + 2, 124, 60)
    }
  }
  ctx.strokeStyle = 'rgba(70,55,45,0.28)'
  ctx.lineWidth = 2
  for (let y = 0; y <= S; y += 64) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(S, y)
    ctx.stroke()
    for (let x = (y / 64) % 2 ? 64 : 0; x <= S; x += 128) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x, y + 64)
      ctx.stroke()
    }
  }
  grain(ctx, S, S, r, 3000)
  return finish(c)
}

export function grass(seed: number) {
  const ph = photo('leafy_grass')
  if (ph) {
    const [pc, pctx] = canvas(1024, 1024)
    pctx.filter = `brightness(${(0.62 / mean(ph)).toFixed(3)}) saturate(0.9)`
    pctx.drawImage(ph, 0, 0, 1024, 1024)
    pctx.filter = 'none'
    pctx.globalCompositeOperation = 'multiply'
    pctx.fillStyle = '#d9efb4'
    pctx.fillRect(0, 0, 1024, 1024)
    return relief(finish(pc), 'leafy_grass', 'grass', 1024, 1024, 1, 1)
  }
  const S = 512
  const [c, ctx] = canvas(S, S)
  const r = rng(seed)
  ctx.fillStyle = '#88a864'
  ctx.fillRect(0, 0, S, S)
  for (let i = 0; i < 9000; i++) {
    const g = 110 + r() * 70
    ctx.fillStyle = `rgba(${g * 0.72},${g},${g * 0.42},${0.1 + r() * 0.2})`
    ctx.fillRect(r() * S, r() * S, 2 + r() * 5, 2 + r() * 5)
  }
  for (let i = 0; i < 40; i++) {
    const x = r() * S
    const y = r() * S
    const rad = 30 + r() * 60
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, `rgba(${r() > 0.5 ? '170,190,90' : '70,110,60'},0.16)`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  return finish(c)
}

/** How many metres one tile of the grass covers: the photo is a small patch, the painted one a large one. */
export const grassTile = () => (photo('leafy_grass') ? 5 : 15.5)

/** Tree bark and bench wood, or nothing when the photos are not there. */
export function bark() {
  const ph = photo('bark_brown_02')
  if (!ph) return null
  const [c, ctx] = canvas(512, 512)
  ctx.drawImage(ph, 0, 0, 512, 512)
  return relief(finish(c), 'bark_brown_02', 'bark', 512, 512, 1, 1)
}
export function wood(color: string) {
  const ph = photo('oak_wood_planks')
  if (!ph) return null
  const [c, ctx] = canvas(512, 512)
  tile(ctx, ph, 512, 512, 1, 1, color, 1.1)
  return relief(finish(c), 'oak_wood_planks', 'wood', 512, 512, 1, 1)
}

/** The basketball court in the yard, drawn once. */
export function court() {
  const [c, ctx] = canvas(512, 576)
  ctx.fillStyle = '#b5654a'
  ctx.fillRect(0, 0, 512, 576)
  ctx.fillStyle = '#4f7f8c'
  ctx.fillRect(176, 0, 160, 150)
  ctx.fillRect(176, 426, 160, 150)
  grain(ctx, 512, 576, rng(7), 5000)
  ctx.strokeStyle = 'rgba(245,238,225,0.9)'
  ctx.lineWidth = 5
  ctx.strokeRect(12, 12, 488, 552)
  ctx.beginPath()
  ctx.moveTo(12, 288)
  ctx.lineTo(500, 288)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(256, 288, 56, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeRect(176, 12, 160, 138)
  ctx.strokeRect(176, 426, 160, 138)
  ctx.beginPath()
  ctx.arc(256, 150, 56, 0, Math.PI)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(256, 426, 56, Math.PI, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(256, 40, 210, 0.12, Math.PI - 0.12)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(256, 536, 210, Math.PI + 0.12, -0.12)
  ctx.stroke()
  return finish(c, false)
}

/** A sign: letters on a plate. */
export function sign(text: string, opts: { fg?: string; bg?: string; w?: number; h?: number; font?: string; sub?: string } = {}) {
  const w = opts.w ?? 1024
  const h = opts.h ?? 160
  const [c, ctx] = canvas(w, h)
  ctx.fillStyle = opts.bg ?? '#efe5d2'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = opts.fg ?? '#3a2c24'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const size = opts.sub ? h * 0.42 : h * 0.52
  let px = size
  for (;;) {
    ctx.font = `${opts.font ?? '600'} ${px}px Georgia, "Times New Roman", serif`
    if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px * 0.12}px`
    if (ctx.measureText(text).width <= w * 0.9 || px < 12) break
    px -= 2
  }
  ctx.fillText(text, w / 2, opts.sub ? h * 0.4 : h / 2 + 4)
  if (opts.sub) {
    ctx.font = `500 ${h * 0.2}px Georgia, serif`
    ctx.fillText(opts.sub, w / 2, h * 0.78)
  }
  return finish(c, false)
}

/** A soft round sprite: lamp glow, cloud puff, fountain spray. */
export function glow(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const [c, ctx] = canvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, inner)
  g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.45)'))
  g.addColorStop(1, outer)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return finish(c, false)
}

export function cloud(seed: number) {
  const [c, ctx] = canvas(512, 256)
  const r = rng(seed)
  for (let i = 0; i < 26; i++) {
    const x = 90 + r() * 330
    const y = 110 + (r() - 0.5) * 70
    const rad = 36 + r() * 60
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, 'rgba(255,255,255,0.5)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  return finish(c, false)
}

export function busWindows() {
  const [c, ctx] = canvas(512, 128)
  ctx.fillStyle = '#e9e2d2'
  ctx.fillRect(0, 0, 512, 128)
  ctx.fillStyle = '#d9634a'
  ctx.fillRect(0, 92, 512, 14)
  ctx.fillStyle = '#26323c'
  for (let x = 16; x < 500; x += 82) {
    ctx.beginPath()
    ctx.roundRect(x, 18, 70, 58, 8)
    ctx.fill()
  }
  return finish(c, false)
}

/* ------------------------------------------------------------------ 2050 */

export type Facade2050 = 'curtain' | 'fins' | 'panel' | 'bronze' | 'shop'
/**
 * A 2050 facade, two bays wide and two floors high: floor-to-ceiling glass in
 * slim frames, with timber fins or mineral panels depending on the kind.
 * Returns the colour, what lights up in the evening, and a map that makes the
 * glass smooth and reflective while frames and panels stay matt.
 */
export function facade2050(kind: Facade2050, seed: number) {
  const S = 512
  const [c, x] = canvas(S, S)
  const [e, ex] = canvas(S, S)
  const [o, ox] = canvas(S, S)
  const r = rng(seed)
  const frame = kind === 'bronze' ? '#4a3d33' : kind === 'fins' ? '#3d3a36' : '#e9e7e1'
  const tint = kind === 'bronze' ? [118, 94, 72] : kind === 'shop' ? [84, 112, 118] : [78, 112, 128]
  x.fillStyle = frame
  x.fillRect(0, 0, S, S)
  ex.fillStyle = '#000'
  ex.fillRect(0, 0, S, S)
  // matt, not metallic, by default (green = roughness, blue = metalness)
  ox.fillStyle = 'rgb(0,190,0)'
  ox.fillRect(0, 0, S, S)
  const panes = kind === 'shop' ? 2 : 4
  const pw = S / panes
  for (let f = 0; f < 2; f++) {
    const y0 = f * 256
    for (let p = 0; p < panes; p++) {
      const px = p * pw
      const solid = kind === 'panel' && (p + f) % 2 === 1
      const gx = px + 4, gy = y0 + (kind === 'shop' ? 14 : 22), gw = pw - 8, gh = 256 - (kind === 'shop' ? 22 : 34)
      if (solid) {
        // a mineral panel with a narrow window slot
        x.fillStyle = r() > 0.5 ? '#efece4' : '#e3ded3'
        x.fillRect(gx, gy, gw, gh)
        const sw = gw * 0.34
        const g = x.createLinearGradient(0, gy, 0, gy + gh)
        g.addColorStop(0, `rgb(${tint[0] + 40},${tint[1] + 36},${tint[2] + 30})`)
        g.addColorStop(1, `rgb(${tint[0] - 50},${tint[1] - 52},${tint[2] - 50})`)
        x.fillStyle = g
        x.fillRect(gx + gw * 0.5 - sw / 2, gy + 10, sw, gh - 20)
        ox.fillStyle = 'rgb(0,28,200)'
        ox.fillRect(gx + gw * 0.5 - sw / 2, gy + 10, sw, gh - 20)
        if (r() > 0.5) { ex.fillStyle = `rgba(255,214,160,${0.5 + r() * 0.5})`; ex.fillRect(gx + gw * 0.5 - sw / 2, gy + 10, sw, gh - 20) }
        continue
      }
      // glass: sky at the top, the room behind it lower down
      const d = (r() - 0.5) * 22
      const g = x.createLinearGradient(0, gy, 0, gy + gh)
      g.addColorStop(0, `rgb(${tint[0] + 30 + d},${tint[1] + 28 + d},${tint[2] + 26 + d})`)
      g.addColorStop(0.6, `rgb(${tint[0] + d},${tint[1] + d},${tint[2] + d})`)
      g.addColorStop(1, `rgb(${tint[0] - 34 + d},${tint[1] - 36 + d},${tint[2] - 34 + d})`)
      if (kind === 'shop') {
        // what is inside shows through: shelves, a counter, warm light
        x.fillStyle = g
        x.fillRect(gx, gy, gw, gh)
        x.fillStyle = 'rgba(255,214,160,0.16)'
        x.fillRect(gx + 10, gy + gh * 0.3, gw - 20, gh * 0.62)
        x.fillStyle = 'rgba(40,34,30,0.5)'
        for (let sy = 0.42; sy < 0.8; sy += 0.14) x.fillRect(gx + 22, gy + gh * sy, gw * (0.3 + r() * 0.3), 5)
        x.fillStyle = 'rgba(60,48,40,0.55)'
        x.fillRect(gx + gw * 0.55, gy + gh * 0.72, gw * 0.36, gh * 0.22)
      }
      x.fillStyle = g
      x.fillRect(gx, gy, gw, gh)
      ox.fillStyle = 'rgb(0,24,205)'
      ox.fillRect(gx, gy, gw, gh)
      // a blind part of the way down, or a plant behind the glass
      const what = r()
      if (what > 0.7) {
        const bh = gh * (0.2 + r() * 0.35)
        x.fillStyle = 'rgba(226,222,212,0.7)'
        x.fillRect(gx, gy, gw, bh)
        ox.fillStyle = 'rgb(0,150,0)'
        ox.fillRect(gx, gy, gw, bh)
      } else if (what < 0.22) {
        x.fillStyle = 'rgba(70,110,70,0.55)'
        x.beginPath(); x.ellipse(gx + gw * (0.3 + r() * 0.4), gy + gh - 26, gw * 0.2, 30, 0, 0, 7); x.fill()
      }
      // a diagonal sheen so the glass does not read as paint
      const sh = x.createLinearGradient(gx, gy, gx + gw, gy + gh)
      sh.addColorStop(0.35, 'rgba(255,255,255,0)')
      sh.addColorStop(0.5, 'rgba(255,255,255,0.08)')
      sh.addColorStop(0.62, 'rgba(255,255,255,0)')
      x.fillStyle = sh
      x.fillRect(gx, gy, gw, gh)
      if (kind === 'fins') {
        // timber fins in front of the glass
        for (const fx of [gx - 4, gx + gw - 10]) {
          const w = x.createLinearGradient(fx, 0, fx + 14, 0)
          w.addColorStop(0, '#8d623c'); w.addColorStop(0.5, '#c79a66'); w.addColorStop(1, '#8d623c')
          x.fillStyle = w
          x.fillRect(fx, y0 + 6, 14, 250)
          ox.fillStyle = 'rgb(0,170,0)'
          ox.fillRect(fx, y0 + 6, 14, 250)
          ex.fillStyle = '#000'
          ex.fillRect(fx, y0 + 6, 14, 250)
        }
      }
      // evening: most rooms are lit, warm, some dimmer, a few cool
      const lit = r()
      if (lit > (kind === 'shop' ? 0.05 : 0.38)) {
        const cool = r() > 0.85
        const a = kind === 'shop' ? 0.95 : 0.45 + r() * 0.5
        const lg = ex.createLinearGradient(0, gy, 0, gy + gh)
        lg.addColorStop(0, cool ? `rgba(190,225,255,${a})` : `rgba(255,222,170,${a})`)
        lg.addColorStop(1, cool ? `rgba(150,190,235,${a * 0.6})` : `rgba(255,186,120,${a * 0.6})`)
        ex.fillStyle = lg
        ex.fillRect(gx, gy, gw, gh)
      }
    }
    // the floor edge
    x.fillStyle = kind === 'bronze' || kind === 'fins' ? '#2c2a28' : '#f4f2ec'
    x.fillRect(0, y0, S, kind === 'shop' ? 10 : 16)
    ex.fillStyle = '#000'
    ex.fillRect(0, y0, S, 16)
    ox.fillStyle = 'rgb(0,170,0)'
    ox.fillRect(0, y0, S, 16)
  }
  const map = finish(c)
  const emissive = finish(e)
  const orm = finish(o, true, false)
  return { map, emissive, orm }
}

/** A 2050 road surface: fine dark paving with a thin luminous guide line along each edge. Returns colour and glow. */
export function smartRoad(seed: number, centre: boolean) {
  const ph = photo('asphalt_02')
  const K = ph ? 2 : 1
  const [c, ctx] = canvas(256 * K, 512 * K)
  const [e, ex] = canvas(256, 512)
  const r = rng(seed)
  if (ph) {
    tile(ctx, ph, 256 * K, 512 * K, 2, 4, '#55595c', 0.8)
    ctx.scale(K, K)
  } else {
    ctx.fillStyle = '#4c5154'
    ctx.fillRect(0, 0, 256, 512)
    grain(ctx, 256, 512, r, 3000, '0,0,0', '180,190,200')
  }
  ex.fillStyle = '#000'
  ex.fillRect(0, 0, 256, 512)
  for (const [g, glowing] of [[ctx, false], [ex, true]] as [Ctx, boolean][]) {
    // edge guide lines
    g.fillStyle = glowing ? 'rgba(150,235,255,1)' : 'rgba(214,240,246,0.9)'
    g.fillRect(9, 0, 3, 512)
    g.fillRect(244, 0, 3, 512)
    if (centre) {
      // lane guidance: short luminous marks instead of painted dashes
      g.fillStyle = glowing ? 'rgba(150,235,255,0.9)' : 'rgba(214,240,246,0.75)'
      for (let y = 20; y < 512; y += 128) g.fillRect(126.5, y, 3, 56)
    }
  }
  const map = ph ? relief(finish(c), 'asphalt_02', 'smartroad', 512, 1024, 2, 4) : finish(c)
  return { map, emissive: finish(e) }
}

/** A 2050 crossing: broad pale bands set flush in the road, lit along their edges at night. */
export function smartCrossing() {
  const [c, ctx] = canvas(512, 256)
  const [e, ex] = canvas(512, 256)
  ctx.fillStyle = '#4f5457'
  ctx.fillRect(0, 0, 512, 256)
  ex.fillStyle = '#000'
  ex.fillRect(0, 0, 512, 256)
  for (let x = 14; x < 512; x += 50) {
    ctx.fillStyle = 'rgba(236,240,238,0.94)'
    ctx.beginPath(); ctx.roundRect(x, 22, 30, 212, 6); ctx.fill()
    ex.fillStyle = 'rgba(170,240,255,0.55)'
    ex.beginPath(); ex.roundRect(x, 22, 30, 212, 6); ex.fill()
  }
  for (const g of [ctx, ex]) {
    g.fillStyle = g === ctx ? 'rgba(160,232,250,0.95)' : 'rgba(160,240,255,1)'
    g.fillRect(0, 6, 512, 5)
    g.fillRect(0, 245, 512, 5)
  }
  return { map: finish(c, false), emissive: finish(e, false) }
}

/** A cycle and scooter lane: coloured resin with a rider symbol now and then. */
export function cycleLane() {
  const [c, ctx] = canvas(128, 1024)
  ctx.fillStyle = '#3f8f86'
  ctx.fillRect(0, 0, 128, 1024)
  const r = rng(77)
  grain(ctx, 128, 1024, r, 2500, '0,40,40', '200,255,240')
  ctx.fillStyle = 'rgba(240,250,246,0.9)'
  ctx.fillRect(4, 0, 4, 1024)
  ctx.fillRect(120, 0, 4, 1024)
  // a simple bicycle symbol
  ctx.strokeStyle = 'rgba(240,250,246,0.92)'
  ctx.lineWidth = 6
  for (const y of [256, 768]) {
    ctx.beginPath(); ctx.arc(64, y - 30, 20, 0, 7); ctx.stroke()
    ctx.beginPath(); ctx.arc(64, y + 36, 20, 0, 7); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(64, y - 30); ctx.lineTo(50, y + 4); ctx.lineTo(64, y + 36); ctx.moveTo(50, y + 4); ctx.lineTo(80, y - 4); ctx.lineTo(64, y - 30); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(64, y - 110); ctx.lineTo(44, y - 80); ctx.moveTo(64, y - 110); ctx.lineTo(84, y - 80); ctx.moveTo(64, y - 110); ctx.lineTo(64, y - 62); ctx.stroke()
  }
  return finish(c)
}

/** A digital sign: luminous letters on dark glass. Use the same texture as the emissive map. */
export function digitalSign(text: string, opts: { w?: number; h?: number; color?: string; sub?: string } = {}) {
  const w = opts.w ?? 1024
  const h = opts.h ?? 160
  const [c, ctx] = canvas(w, h)
  ctx.fillStyle = '#0d1a22'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = opts.color ?? '#bdf2ff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let px = opts.sub ? h * 0.42 : h * 0.5
  for (;;) {
    ctx.font = `500 ${px}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`
    if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px * 0.16}px`
    if (ctx.measureText(text).width <= w * 0.88 || px < 12) break
    px -= 2
  }
  ctx.fillText(text, w / 2, opts.sub ? h * 0.4 : h / 2 + 2)
  if (opts.sub) {
    ctx.font = `400 ${h * 0.17}px "Segoe UI", Arial, sans-serif`
    ctx.globalAlpha = 0.75
    ctx.fillText(opts.sub, w / 2, h * 0.78)
    ctx.globalAlpha = 1
  }
  ctx.fillStyle = opts.color ?? '#bdf2ff'
  ctx.globalAlpha = 0.5
  ctx.fillRect(w * 0.06, h - 8, w * 0.88, 2)
  return finish(c, false)
}

/** The window band of the shuttle: one dark glass ribbon. */
export function shuttleBand() {
  const [c, ctx] = canvas(512, 128)
  ctx.fillStyle = '#f3f1ec'
  ctx.fillRect(0, 0, 512, 128)
  const g = ctx.createLinearGradient(0, 18, 0, 84)
  g.addColorStop(0, '#5f7f8c'); g.addColorStop(1, '#1c2a33')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.roundRect(-20, 16, 552, 70, 10); ctx.fill()
  ctx.fillStyle = '#58c7d8'
  ctx.fillRect(0, 100, 512, 6)
  return finish(c)
}
