/**
 * The town as a society: who is tied to whom, how a feeling travels along
 * those ties, the log of what has actually happened, and the town's empathy
 * meter, which is worked out from that log and from everyone's wellbeing.
 *
 * Nothing here is random and nothing calls the AI. The ties are written by
 * hand (plain data, like the personalities); the rest is arithmetic on what
 * really happened in this session.
 */
import { store } from '../state/store.ts'
import { cityDirector } from '../state/director.ts'
import type { CityEvent, State } from '../state/store.ts'
import { INHABITANTS, byId } from './inhabitants.ts'

export type BondKind = 'friend' | 'family' | 'support' | 'group' | 'conflict'
export interface Bond {
  a: string
  b: string
  kind: BondKind
  /** 0–1: how close they are (or, for a conflict, how sore it is). */
  strength: number
  /** How `a` would describe `b`, and `b` would describe `a`. */
  ab: string
  ba: string
}

export const BONDS: Bond[] = [
  { a: 'maya', b: 'sami', kind: 'friend', strength: 0.9, ab: 'best friend since primary school', ba: 'best friend since primary school' },
  { a: 'maya', b: 'ines', kind: 'friend', strength: 0.4, ab: 'classmate who is kind to her in private', ba: 'classmate she likes but has never stood up for' },
  { a: 'maya', b: 'okafor', kind: 'support', strength: 0.7, ab: 'the counsellor she almost trusts', ba: 'a student she keeps a quiet eye on' },
  { a: 'maya', b: 'theo', kind: 'conflict', strength: 0.6, ab: 'the one who mocks her in class', ba: 'his usual target' },
  { a: 'maya', b: 'leo', kind: 'conflict', strength: 0.4, ab: 'laughs along when she is mocked', ba: 'someone he teases to stay safe himself' },
  { a: 'leo', b: 'theo', kind: 'group', strength: 0.7, ab: 'the mate whose laugh he follows', ba: 'his audience' },
  { a: 'dario', b: 'marco', kind: 'group', strength: 0.6, ab: 'the one who laughs at his lines', ba: 'the loud one he goes along with' },
  { a: 'dario', b: 'ava', kind: 'conflict', strength: 0.5, ab: 'the new girl he picks on because she is alone', ba: 'the man in the square she is afraid of' },
  { a: 'marco', b: 'kai', kind: 'conflict', strength: 0.3, ab: 'the kid he makes glasses jokes about', ba: 'the man from the repair shop who laughs at his glasses' },
  { a: 'kai', b: 'mia', kind: 'friend', strength: 0.8, ab: 'best friend, draws him into her comics', ba: 'best friend, she stands up for him' },
  { a: 'sami', b: 'kai', kind: 'family', strength: 0.7, ab: 'his little brother', ba: 'his big brother' },
  { a: 'lina', b: 'mia', kind: 'family', strength: 0.9, ab: 'her daughter', ba: 'her mum' },
  { a: 'okafor', b: 'ava', kind: 'support', strength: 0.5, ab: 'a lonely young woman she has started checking in on', ba: 'the one adult in town who asks how she is' },
  { a: 'nora', b: 'ava', kind: 'support', strength: 0.4, ab: 'the shy girl she slips an extra roll to', ba: 'the baker who is nice to her' },
  { a: 'nora', b: 'felix', kind: 'friend', strength: 0.6, ab: 'her old teacher and best customer', ba: 'a former pupil he is proud of' },
  { a: 'nora', b: 'omar', kind: 'friend', strength: 0.5, ab: 'does the bakery deliveries, a good lad', ba: 'the baker he delivers for, like an aunt' },
  { a: 'barros', b: 'okafor', kind: 'friend', strength: 0.6, ab: 'the colleague he trusts most', ba: 'the colleague she trusts most' },
  { a: 'barros', b: 'felix', kind: 'friend', strength: 0.5, ab: 'his old mentor at the school', ba: 'the young teacher he once trained' },
  { a: 'barros', b: 'kai', kind: 'support', strength: 0.4, ab: 'a pupil who had a rough term', ba: 'the teacher who sorted out the name-calling' },
  { a: 'lina', b: 'omar', kind: 'friend', strength: 0.4, ab: 'a neighbour she trusts', ba: 'a neighbour he looks out for' },
]

/** How much other people's feelings move each person (0–1). */
const SENSITIVE: Record<string, number> = {
  ava: 0.9, ines: 0.8, mia: 0.8, sami: 0.8, maya: 0.7, kai: 0.7, okafor: 0.6, nora: 0.6,
  lina: 0.5, felix: 0.5, leo: 0.5, omar: 0.4, barros: 0.4, marco: 0.4, theo: 0.3, dario: 0.2,
}
/**
 * How many hurtful turns each person watches before stepping in on their own.
 * Missing: they never do (Ines and Ava freeze; the ones who bully do not help).
 */
export const COURAGE: Record<string, number> = { omar: 1, nora: 1, lina: 1, barros: 1, okafor: 1, sami: 2, felix: 2, mia: 2, kai: 3 }
/** Share of a feeling that crosses each kind of tie. Rivals do not share feelings. */
const CARRY: Record<BondKind, number> = { family: 0.6, friend: 0.5, support: 0.4, group: 0.25, conflict: 0 }

export interface Tie { id: string; kind: BondKind; strength: number; note: string }
export function tiesOf(id: string): Tie[] {
  return BONDS.filter((b) => b.a === id || b.b === id).map((b) => (b.a === id
    ? { id: b.b, kind: b.kind, strength: b.strength, note: b.ab }
    : { id: b.a, kind: b.kind, strength: b.strength, note: b.ba }))
}
export const tieBetween = (a: string, b: string) => tiesOf(a).find((t) => t.id === b) ?? null
/** For the AI: one line about who this person is tied to. */
export function tiesText(id: string) {
  const t = tiesOf(id)
  return t.length ? ` Ties: ${t.map((x) => `${byId(x.id).name} (${x.note})`).join('; ')}.` : ''
}

export interface Ripple { id: string; name: string; from: string; delta: number; note: string }
/**
 * A change in one person's wellbeing reaches the people tied to them, more
 * strongly across a close tie and into a sensitive person. Returns what moved.
 */
export function ripples(changes: Record<string, number>, skip: string[]): Ripple[] {
  const out = new Map<string, Ripple>()
  for (const [from, d] of Object.entries(changes)) {
    for (const t of tiesOf(from)) {
      if (skip.includes(t.id) || t.id in changes) continue
      const delta = Math.round(d * t.strength * CARRY[t.kind] * (0.5 + (SENSITIVE[t.id] ?? 0.5)))
      if (!delta) continue
      const had = out.get(t.id)
      if (!had || Math.abs(delta) > Math.abs(had.delta)) out.set(t.id, { id: t.id, name: byId(t.id).name, from, delta, note: tieBetween(t.id, from)!.note })
    }
  }
  return [...out.values()]
}

let waveN = 0
/**
 * A change in someone's wellbeing travels, at once, to the people tied to them
 * who are within `within` metres: their wellbeing moves (same arithmetic as
 * `ripples`), their face shows it, and a wave is put on show. Returns what moved.
 */
export function travel(from: string, delta: number, skip: string[], within = Infinity): Ripple[] {
  const rip = ripples({ [from]: delta }, skip).filter((r) => cityDirector.apart(from, r.id) <= within)
  if (rip.length) {
    const s = store.get()
    const moods = { ...s.moods }
    for (const r of rip) moods[r.id] = Math.max(0, Math.min(100, (moods[r.id] ?? byId(r.id).mood) + r.delta))
    store.set({ moods })
    showWaves(rip)
    for (const r of rip) cityDirector.express(r.id, r.delta < 0 ? (moods[r.id] < 40 ? 'sad' : 'anxious') : 'relieved')
  }
  return rip
}
/** Put on show a feeling that has reached other people (their wellbeing has already been changed). */
export function showWaves(rip: Ripple[]) {
  if (!rip.length) return
  const waves = [...store.get().waves, ...rip.map((r) => ({ n: ++waveN, from: r.from, to: r.id, delta: r.delta, note: r.note }))].slice(-24)
  store.set({ waves })
}

let serial = 0
export function logEvent(e: Omit<CityEvent, 'n' | 'at'>) {
  const events = [...store.get().events, { ...e, n: ++serial, at: Date.now() }].slice(-40)
  store.set({ events })
}

const WEIGHT: Record<CityEvent['kind'], number> = { kind: 6, help: 8, harm: -7, ignored: -4, spread: 0 }
export interface Meter { value: number; wellbeing: number; kind: number; harm: number; acts: number }
/**
 * The town's empathy, 0–100: half is everyone's average wellbeing right now,
 * half is the balance of kind and harmful acts recorded in this session.
 */
export function meter(s: State): Meter {
  let sum = 0
  for (const p of INHABITANTS) sum += s.moods[p.id] ?? p.mood
  const wellbeing = sum / INHABITANTS.length
  let acts = 50
  let kind = 0
  let harm = 0
  for (const e of s.events) {
    acts += WEIGHT[e.kind]
    if (e.kind === 'kind' || e.kind === 'help') kind++
    if (e.kind === 'harm' || e.kind === 'ignored') harm++
  }
  acts = Math.max(0, Math.min(100, acts))
  return { value: Math.round(wellbeing * 0.5 + acts * 0.5), wellbeing: Math.round(wellbeing), kind, harm, acts }
}

/** The feeling a wellbeing score shows on a face when nothing else is going on. */
export const restFeeling = (m: number) => (m < 35 ? 'sad' : m < 48 ? 'anxious' : m > 78 ? 'happy' : 'neutral')
