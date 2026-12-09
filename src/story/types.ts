/** Shared vocabulary of the story layer. Nothing here knows about three.js or React. */

export type CharId = 'maya' | 'leo' | 'sami' | 'ines' | 'theo' | 'barros' | 'okafor'
export type Perspective = 'observer' | 'maya' | 'leo'
export type Side = 'maya' | 'leo'

export type Emotion =
  | 'neutral' | 'happy' | 'laugh' | 'sad' | 'hurt' | 'anxious'
  | 'angry' | 'smug' | 'guilty' | 'surprised' | 'caring' | 'thinking'

export type Anim =
  | 'idle' | 'talk' | 'listen' | 'phone' | 'sad' | 'laugh' | 'sit' | 'sitSad'
  | 'sitPhone' | 'crossed' | 'kneel' | 'wave' | 'point' | 'walk' | 'carry'

export type BeatId = 'photo' | 'post' | 'pileon' | 'morning'
export type StopId =
  | 'arrival' | 'street' | 'gate' | 'steps' | 'yard' | 'square' | 'park' | 'pavilion' | 'reflection'

/** A change of face or body language, applied when a line is shown. */
export type Cue = Partial<Record<CharId, { emo?: Emotion; anim?: Anim; /** Walk to this spot (x, z). */ at?: [number, number] }>>

export interface Line {
  /** Who speaks. 'inner' is the played character's own thought; 'chat' is a message on the phone. */
  who: CharId | 'inner' | 'narrator' | 'chat'
  /** For chat lines: the sender's display name. */
  from?: string
  text: string
  cue?: Cue
}

export interface Effects {
  /** Maya's wellbeing. */
  well?: number
  /** Hostility of the class group chat. */
  host?: number
  /** How much Leo understands what he is part of. */
  aware?: number
  /** How many people Maya has around her. */
  support?: number
}

export type Tone = 'harm' | 'avoid' | 'care'

export interface Choice {
  id: string
  label: string
  tone: Tone
  /** One line used in the final summary: "You ...". */
  summary: string
  result: Line[]
  effects: Effects
}

/** What both perspectives have decided so far. This is the shared world state. */
export type Story = Record<Side, Partial<Record<BeatId, string>>>

export interface BeatSide {
  intro: (story: Story) => Line[]
  prompt: string
  choices: (story: Story) => Choice[]
}

export interface Beat {
  id: BeatId
  stop: StopId
  clock: string
  title: string
  /** The fact that is true for both perspectives. */
  fact: (story: Story) => string
  sides: Record<Side, BeatSide>
}

export const emptyStory = (): Story => ({ maya: {}, leo: {} })
