/**
 * Optional sound, generated live with the Web Audio API (no audio files).
 * A soft two-note drone that sours as things get worse for Maya, plus small
 * interface tones. Sound is never the only carrier of meaning: every line is on screen. Off until the visitor switches it on.
 */

let ctx: AudioContext | null = null
let master: GainNode | null = null
let droneB: OscillatorNode | null = null
let filter: BiquadFilterNode | null = null

function ensure(): boolean {
  if (ctx) return true
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return false
  try {
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)

    filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 520
    filter.connect(master)

    const droneGain = ctx.createGain()
    droneGain.gain.value = 0.5
    droneGain.connect(filter)

    const a = ctx.createOscillator()
    a.type = 'sine'
    a.frequency.value = 110
    a.connect(droneGain)
    a.start()

    droneB = ctx.createOscillator()
    droneB.type = 'triangle'
    droneB.frequency.value = 165 // a calm fifth above
    droneB.connect(droneGain)
    droneB.start()

    // A very slow swell so the drone breathes.
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.frequency.value = 0.08
    lfoGain.gain.value = 0.18
    lfo.connect(lfoGain)
    lfoGain.connect(droneGain.gain)
    lfo.start()
    return true
  } catch {
    ctx = null
    return false
  }
}

export function setSound(on: boolean) {
  if (on && !ensure()) return
  if (!ctx || !master) return
  if (on) void ctx.resume()
  master.gain.cancelScheduledValues(ctx.currentTime)
  master.gain.linearRampToValueAtTime(on ? 0.07 : 0, ctx.currentTime + 0.6)
}

/** 0 = warm fifth, 1 = uneasy tritone and a brighter, harsher filter. */
export function setTension(distress: number) {
  if (!ctx || !droneB || !filter) return
  const t = ctx.currentTime + 0.5
  droneB.frequency.linearRampToValueAtTime(165 - distress * 9.5, t)
  filter.frequency.linearRampToValueAtTime(520 + distress * 900, t)
}

export function tone(kind: 'step' | 'warm' | 'cold') {
  if (!ctx || !master || master.gain.value === 0) return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const [from, to] = kind === 'warm' ? [440, 660] : kind === 'cold' ? [330, 196] : [392, 392]
  osc.type = 'sine'
  osc.frequency.setValueAtTime(from, now)
  osc.frequency.exponentialRampToValueAtTime(to, now + 0.22)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.9, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45)
  osc.connect(gain)
  gain.connect(master)
  osc.start(now)
  osc.stop(now + 0.5)
}
