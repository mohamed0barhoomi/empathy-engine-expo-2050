/**
 * One small store shared by the 3D world and the interface.
 * The world reads it every frame; React subscribes with `useStore`.
 */
import { useSyncExternalStore } from 'react'
import { emptyStory } from '../story/types.ts'
import type { BeatId, CharId, Choice, Line, Perspective, Side, Story } from '../story/types.ts'
import type { TalkOption } from '../story/talk.ts'

export interface ChatMsg {
  from: string
  text: string
  mine: boolean
}

/** A conversation in progress: a story moment or a free chat with one character. */
export interface Scene {
  kind: 'beat' | 'talk'
  title: string
  beat?: BeatId
  side?: Side
  char?: CharId
  lines: Line[]
  index: number
  phase: 'lines' | 'choose' | 'result' | 'end'
  prompt?: string
  choices?: Choice[]
  options?: TalkOption[]
  /** Free-chat questions already asked. */
  asked: number[]
  picked?: Choice
}

/** One message of a live (AI) conversation. */
export interface LiveMsg {
  /** Inhabitant id, or 'me' for the visitor's character. */
  who: string
  name: string
  text: string
  emotion?: string
  /** What they think but do not say (written by the AI; shown through the Empathy Lens). */
  thought?: string
  /** Their wellbeing after this line, as the AI judged it. */
  mood?: number
}
export interface Suggestion {
  tone: string
  text: string
}
/** A conversation with the town's AI-driven inhabitants. */
export interface Live {
  /** The inhabitants taking part (not the visitor's own character). */
  ids: string[]
  /** 'approach': the visitor walked up to them. 'bullied': they walked up to the visitor. */
  kind: 'approach' | 'bullied' | 'asked' | 'witness'
  msgs: LiveMsg[]
  suggestions: Suggestion[]
  busy: boolean
  error: string | null
  ended: boolean
  /** Name of an inhabitant who has said they want to go. They stay: only the visitor ends a conversation. */
  wantsOut: string | null
  overLine: boolean
  aftermath: { id: string; name: string; thought: string; mood: number }[] | null
  /** People who were not there but are tied to someone who was, and feel it too. */
  ripples: { id: string; name: string; from: string; delta: number; note: string }[]
  /** What has already reached people nearby while the conversation is going on: their id → change so far. */
  reach: Record<string, number>
  /** The reality being lived now, and the ones set aside by rewinding. */
  reality: string
  realities: Reality[]
}
/** Another way the same conversation went, kept after a rewind. A simulation that the town does not remember. */
export interface Reality {
  id: number
  label: string
  /** Index in `msgs` of the first message that differs from the reality lived now. */
  forkAt: number
  msgs: LiveMsg[]
  /** Wellbeing of the people in it at the point it was left. */
  moods: Record<string, number>
}
/** Something that really happened in the town during this session. */
export interface CityEvent {
  n: number
  at: number
  kind: 'kind' | 'help' | 'harm' | 'ignored' | 'spread'
  text: string
  /** The people concerned; for 'spread', [from, to]. */
  who: string[]
}
/** A feeling on its way from one person to someone tied to them: what is drawn as a travelling line. */
export interface Wave {
  n: number
  from: string
  to: string
  /** The change in the wellbeing of `to` that it carries (already applied). */
  delta: number
  /** What `from` is to `to`. */
  note: string
}
/** An inhabitant or a situation asking for the visitor's attention. Never forced: it can be declined. */
export interface Invite {
  kind: 'asked' | 'witness'
  ids: string[]
  text: string
}

export type PanelId = 'problem' | 'solution' | 'reflect' | 'people'

export interface State {
  ready: boolean
  failed: boolean
  started: boolean
  paused: boolean
  /** Index of the stop the drone is at or nearest to. */
  stop: number
  /** True while the drone is close enough to the stop for its content to show. */
  arrived: boolean
  /** 0..1 along the whole route. */
  progress: number
  perspective: Perspective
  story: Story
  scene: Scene | null
  chat: ChatMsg[]
  panel: PanelId | null
  hover: CharId | null
  sound: boolean
  reduced: boolean
  bigText: boolean
  presenter: boolean
  menu: boolean
  help: boolean
  /** 'tour' is the guided story; 'city' is the free, living town. */
  mode: 'tour' | 'city'
  /** Which side of bullying the visitor is exploring in the city. */
  role: 'bully' | 'victim'
  /** 'fly' is the free camera; 'walk' is being inside a body. */
  cam: 'fly' | 'walk'
  /** The inhabitant the visitor controls, if any. */
  me: string | null
  /** The inhabitant picked with the mouse while flying. */
  selected: string | null
  /** The inhabitant close enough to talk to while walking. */
  near: string | null
  live: Live | null
  /** Wellbeing of each inhabitant, 0–100. Changes with what is said to them. */
  moods: Record<string, number>
  /** What each inhabitant remembers about the visitor's characters in this session. */
  memories: Record<string, string[]>
  /** Whether the AI service answered the last health check. */
  aiOk: boolean | null
  /** True once realistic bodies are loaded (false: simple figures). */
  realPeople: boolean
  /** A one-line notice in the city view. */
  notice: string | null
  /** The Empathy Lens: feelings as light, hidden thoughts, ties between people. */
  lens: boolean
  /** The holographic companion that observes and explains. */
  companion: boolean
  /** What the companion last said. */
  coach: { text: string; n: number } | null
  /** The latest private thought the AI wrote for each inhabitant. */
  thoughts: Record<string, { text: string; at: number }>
  /** The inhabitant whose thought is being asked for right now. */
  wondering: string | null
  events: CityEvent[]
  /** Evening instead of midday in the living city. */
  night: boolean
  invite: Invite | null
  /** Feelings travelling between people right now (the last few). */
  waves: Wave[]
  /** A possible future version of an inhabitant, as a hologram. */
  future: { id: string; text: string | null; busy: boolean; error: string | null } | null
  /** The town panel: the empathy meter, what happened, who is tied to whom. */
  townPanel: boolean
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const initial = (): State => ({
  ready: false,
  failed: false,
  started: false,
  paused: false,
  stop: 0,
  arrived: true,
  progress: 0,
  perspective: 'observer',
  story: emptyStory(),
  scene: null,
  chat: [],
  panel: null,
  hover: null,
  sound: false,
  reduced: prefersReducedMotion(),
  bigText: false,
  presenter: false,
  menu: false,
  help: false,
  mode: 'tour',
  role: 'victim',
  cam: 'fly',
  me: null,
  selected: null,
  near: null,
  live: null,
  moods: {},
  memories: {},
  aiOk: null,
  realPeople: false,
  notice: null,
  lens: false,
  companion: false,
  coach: null,
  thoughts: {},
  wondering: null,
  events: [],
  night: false,
  invite: null,
  waves: [],
  future: null,
  townPanel: false,
})

let state = initial()
const listeners = new Set<() => void>()

export const store = {
  get: () => state,
  set(patch: Partial<State>) {
    let changed = false
    for (const k in patch) {
      if (patch[k as keyof State] !== state[k as keyof State]) {
        changed = true
        break
      }
    }
    if (!changed) return
    state = { ...state, ...patch }
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
  /** Start again from the beginning, keeping the visitor's settings. */
  reset() {
    const { ready, failed, sound, reduced, bigText, presenter, aiOk, realPeople } = state
    state = { ...initial(), ready, failed, sound, reduced, bigText, presenter, aiOk, realPeople }
    listeners.forEach((l) => l())
  },
}

export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(store.subscribe, () => pick(state))
}
