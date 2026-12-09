/**
 * Spoken voices for the living city, using the speech built into the browser
 * (Web Speech API). Only voices installed on this computer are used, so the
 * words are not sent anywhere to be spoken. On when Sound is on.
 *
 * The mouth of the speaker moves from the moment the voice starts until it
 * stops. It is not matched syllable by syllable.
 */
import { byId } from '../city/inhabitants.ts'
import { store } from '../state/store.ts'

const synth: SpeechSynthesis | null = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
let voices: SpeechSynthesisVoice[] = []
const FEMALE = /zira|hazel|susan|catherine|linda|heera|female|woman|samantha|karen|moira|tessa|victoria|fiona/i
const MALE = /david|mark|george|james|richard|ravi|sean|\bmale|man\b|daniel|alex|fred|tom\b/i

function load() {
  if (!synth) return
  const all = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'))
  const local = all.filter((v) => v.localService)
  voices = local
}
if (synth) {
  load()
  synth.addEventListener?.('voiceschanged', load)
}

/** True when a line would actually be heard. */
export const voiceOn = () => !!synth && store.get().sound && voices.length > 0
export const voiceAvailable = () => !!synth && voices.length > 0

function pick(female: boolean, seed: number) {
  const want = voices.filter((v) => (female ? FEMALE : MALE).test(v.name))
  const pool = want.length ? want : voices
  return pool[seed % pool.length]
}

/**
 * Say a line in the voice of an inhabitant. Resolves when the voice has
 * finished (or straight away when there is no voice). `onStart` is called at
 * the moment the sound really begins.
 */
export function say(id: string, text: string, onStart?: () => void): Promise<void> {
  const words = text.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').trim()
  if (!voiceOn() || !words) {
    onStart?.()
    return Promise.resolve()
  }
  const who = byId(id)
  const female = who.avatar.startsWith('Female')
  const child = who.avatar.includes('Child') || who.age < 13
  const seed = [...id].reduce((n, c) => n + c.charCodeAt(0), 0)
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(words)
    const v = pick(female, seed)
    if (v) { u.voice = v; u.lang = v.lang }
    u.pitch = Math.max(0.5, Math.min(2, (child ? 1.55 : female ? 1.08 : 0.82) + ((seed % 7) - 3) * 0.035))
    u.rate = child ? 1.08 : 1 + ((seed % 5) - 2) * 0.02
    let done = false
    let started = false
    const finish = () => { if (!done) { done = true; window.clearTimeout(guard); resolve() } }
    const begin = () => { if (!started) { started = true; onStart?.() } }
    // some browsers never fire the events; do not let a conversation hang on that
    const guard = window.setTimeout(() => { begin(); finish() }, 2500 + words.length * 95)
    u.onstart = begin
    u.onend = finish
    u.onerror = () => { begin(); finish() }
    synth!.speak(u)
  })
}

/** Stop any voice at once (the conversation was closed). */
export function hush() {
  synth?.cancel()
}
