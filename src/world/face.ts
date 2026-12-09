/**
 * Faces are painted on a canvas and wrapped around the head.
 * Each emotion is a small set of numbers (brows, eyelids, mouth), so a face can
 * change expression, blink and move its mouth while talking.
 */
import type { Emotion } from '../story/types.ts'
import type { Look } from '../story/characters.ts'

interface Expr {
  /** Inner end of the brow: positive = raised (worry, sadness), negative = lowered (anger). */
  browIn: number
  /** Whole brow height. */
  browUp: number
  /** 1 = wide open, 0.5 = heavy lids. */
  open: number
  /** Mouth corners: 1 = smile, -1 = frown. */
  smile: number
  /** Mouth opening at rest. */
  gap: number
  /** Where the eyes look: x right, y down. */
  gaze: [number, number]
  tears?: boolean
  blush?: number
  /** One corner higher than the other. */
  smirk?: number
}

const E: Record<Emotion, Expr> = {
  neutral: { browIn: 0, browUp: 0, open: 0.92, smile: 0.12, gap: 0, gaze: [0, 0] },
  happy: { browIn: 0.1, browUp: 0.25, open: 0.85, smile: 0.9, gap: 0.15, gaze: [0, 0] },
  laugh: { browIn: 0.1, browUp: 0.5, open: 0.3, smile: 1, gap: 0.85, gaze: [0, 0] },
  sad: { browIn: 0.75, browUp: 0, open: 0.62, smile: -0.6, gap: 0, gaze: [0, 0.45] },
  hurt: { browIn: 1, browUp: 0.1, open: 0.7, smile: -0.85, gap: 0.12, gaze: [0, 0.35], tears: true, blush: 0.5 },
  anxious: { browIn: 0.7, browUp: 0.35, open: 1.05, smile: -0.3, gap: 0.08, gaze: [0.3, 0.1] },
  angry: { browIn: -0.9, browUp: -0.2, open: 0.78, smile: -0.5, gap: 0.05, gaze: [0, 0] },
  smug: { browIn: -0.25, browUp: 0.15, open: 0.62, smile: 0.5, gap: 0, gaze: [0.25, 0], smirk: 0.7 },
  guilty: { browIn: 0.6, browUp: -0.05, open: 0.66, smile: -0.35, gap: 0, gaze: [-0.35, 0.45], blush: 0.35 },
  surprised: { browIn: 0.2, browUp: 0.9, open: 1.2, smile: -0.1, gap: 0.6, gaze: [0, 0] },
  caring: { browIn: 0.5, browUp: 0.2, open: 0.85, smile: 0.4, gap: 0, gaze: [0, 0.05] },
  thinking: { browIn: -0.1, browUp: 0.3, open: 0.8, smile: -0.05, gap: 0, gaze: [0.4, -0.35] },
}

function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v + amount * 255)))
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`
}

/**
 * Paint a face. The head's front is at one quarter of the texture's width.
 * `blink` 0..1 closes the lids; `talk` 0..1 opens the mouth.
 */
export function paintFace(ctx: CanvasRenderingContext2D, look: Look, emo: Emotion, blink: number, talk: number) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const u = W / 1024 // drawing unit
  const e = E[emo]
  const cx = W * 0.25
  const cy = H * 0.5

  ctx.fillStyle = look.skin
  ctx.fillRect(0, 0, W, H)
  // soft shading under the chin and around the jaw
  const jaw = ctx.createLinearGradient(0, H * 0.62, 0, H)
  jaw.addColorStop(0, 'rgba(0,0,0,0)')
  jaw.addColorStop(1, 'rgba(60,20,10,0.22)')
  ctx.fillStyle = jaw
  ctx.fillRect(0, H * 0.62, W, H * 0.38)

  if (look.beard) {
    const b = ctx.createRadialGradient(cx, cy + 96 * u, 10 * u, cx, cy + 80 * u, 150 * u)
    b.addColorStop(0, shade(look.hair, 0.02))
    b.addColorStop(0.75, shade(look.hair, 0.05))
    b.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = b
    ctx.beginPath()
    ctx.ellipse(cx, cy + 96 * u, 118 * u, 80 * u, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = look.skin
    ctx.beginPath()
    ctx.ellipse(cx, cy + 46 * u, 70 * u, 30 * u, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // cheeks
  const blush = 0.16 + (e.blush ?? 0) * 0.4
  for (const s of [-1, 1]) {
    const g = ctx.createRadialGradient(cx + s * 78 * u, cy + 40 * u, 0, cx + s * 78 * u, cy + 40 * u, 44 * u)
    g.addColorStop(0, `rgba(225,95,80,${blush})`)
    g.addColorStop(1, 'rgba(225,95,80,0)')
    ctx.fillStyle = g
    ctx.fillRect(cx + s * 78 * u - 46 * u, cy - 6 * u, 92 * u, 92 * u)
  }

  const open = Math.max(0.04, e.open * (1 - blink))
  const eyeY = cy - 22 * u
  for (const s of [-1, 1]) {
    const ex = cx + s * 50 * u
    const rw = 25 * u
    const rh = 31 * u * Math.min(1.1, open)
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(ex, eyeY, rw, rh, 0, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = '#fbf7f0'
    ctx.fillRect(ex - rw, eyeY - 40 * u, rw * 2, 80 * u)
    const ix = ex + e.gaze[0] * 9 * u
    const iy = eyeY + e.gaze[1] * 11 * u
    ctx.fillStyle = look.iris
    ctx.beginPath()
    ctx.arc(ix, iy, 17 * u, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#16100c'
    ctx.beginPath()
    ctx.arc(ix, iy, 9 * u, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.beginPath()
    ctx.arc(ix - 6 * u, iy - 7 * u, 4.6 * u, 0, Math.PI * 2)
    ctx.fill()
    // the upper lid casts a little shadow
    ctx.fillStyle = 'rgba(40,15,10,0.22)'
    ctx.fillRect(ex - rw, eyeY - rh, rw * 2, 7 * u)
    ctx.restore()
    // lash line
    ctx.strokeStyle = shade(look.hair, -0.05)
    ctx.lineWidth = 4.5 * u
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.ellipse(ex, eyeY, rw, rh, 0, Math.PI * 1.08, Math.PI * 1.92)
    ctx.stroke()

    // brow: inner end near the nose, outer end towards the temple
    const by = eyeY - 44 * u - e.browUp * 12 * u
    ctx.strokeStyle = shade(look.hair, 0.02)
    ctx.lineWidth = 8.5 * u
    ctx.beginPath()
    ctx.moveTo(ex - s * 24 * u, by - e.browIn * 13 * u)
    ctx.quadraticCurveTo(ex + s * 4 * u, by - 7 * u, ex + s * 31 * u, by + Math.max(0, e.browIn) * 7 * u + 2 * u)
    ctx.stroke()

    if (e.tears) {
      ctx.fillStyle = 'rgba(190,225,245,0.85)'
      ctx.beginPath()
      ctx.ellipse(ex + s * 8 * u, eyeY + rh + 16 * u, 5 * u, 11 * u, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // mouth
  const my = cy + 66 * u
  const half = 30 * u
  const curve = e.smile * 15 * u
  const smirk = (e.smirk ?? 0) * 9 * u
  const gap = Math.min(1, e.gap + talk * 0.7) * 20 * u
  ctx.lineCap = 'round'
  if (gap > 2 * u) {
    ctx.fillStyle = '#5a1f1c'
    ctx.beginPath()
    ctx.moveTo(cx - half, my - curve * 0.5)
    ctx.quadraticCurveTo(cx, my + curve * 0.4 - gap * 0.25, cx + half, my - curve * 0.5 - smirk)
    ctx.quadraticCurveTo(cx, my + curve + gap * 1.5, cx - half, my - curve * 0.5)
    ctx.fill()
    if (e.smile > 0.4) {
      ctx.fillStyle = '#fbf7f0'
      ctx.fillRect(cx - half * 0.6, my - curve * 0.25 - gap * 0.05, half * 1.2, Math.min(6 * u, gap * 0.4))
    }
  }
  ctx.strokeStyle = shade(look.skin, -0.3)
  ctx.lineWidth = 5.5 * u
  ctx.beginPath()
  ctx.moveTo(cx - half, my - curve * 0.5)
  ctx.quadraticCurveTo(cx, my + curve + (gap > 2 * u ? gap * 1.5 : 0), cx + half, my - curve * 0.5 - smirk)
  ctx.stroke()
}
