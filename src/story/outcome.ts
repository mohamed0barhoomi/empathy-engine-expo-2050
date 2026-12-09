/**
 * Turns the decisions of BOTH perspectives into one state of the world.
 * Pure functions, so they can be unit-tested without a browser.
 */
import { BEATS, poster } from './scenario.ts'
import type { Effects, Side, Story } from './types.ts'

export interface Outcome {
  well: number
  host: number
  aware: number
  support: number
}

/** The situation as it stands before anyone has chosen anything. */
export const BASELINE: Outcome = { well: 55, host: 45, aware: 30, support: 20 }

const clamp = (n: number) => Math.max(0, Math.min(100, n))

export function chosen(story: Story, side: Side, beatIndex: number) {
  const beat = BEATS[beatIndex]
  const id = story[side][beat.id]
  return id ? beat.sides[side].choices(story).find((c) => c.id === id) : undefined
}

export function outcome(story: Story): Outcome {
  const total: Required<Effects> = { well: 0, host: 0, aware: 0, support: 0 }
  for (const side of ['maya', 'leo'] as Side[]) {
    BEATS.forEach((_, i) => {
      const c = chosen(story, side, i)
      if (!c) return
      total.well += c.effects.well ?? 0
      total.host += c.effects.host ?? 0
      total.aware += c.effects.aware ?? 0
      total.support += c.effects.support ?? 0
    })
  }
  return {
    well: clamp(BASELINE.well + total.well),
    host: clamp(BASELINE.host + total.host),
    aware: clamp(BASELINE.aware + total.aware),
    support: clamp(BASELINE.support + total.support),
  }
}

export const played = (story: Story, side: Side) => BEATS.filter((b) => story[side][b.id]).length
export const complete = (story: Story, side: Side) => played(story, side) === BEATS.length

export interface Ending {
  title: string
  text: string
  tone: 'warm' | 'mixed' | 'cold'
}

export function ending(story: Story, side: Side): Ending | null {
  if (!complete(story, side)) return null
  const o = outcome(story)
  if (side === 'maya') {
    if (o.support >= 40 && o.well >= 60)
      return { tone: 'warm', title: 'Not alone with it', text: 'The photo existed, and it hurt. But adults and a friend know, the post is being dealt with, and Maya walks back in with people beside her.' }
    if (o.support >= 28 || o.well >= 50)
      return { tone: 'mixed', title: 'Holding on', text: 'Maya protected herself in some ways and carried the rest alone. She is at school, but she checks her phone before every lesson.' }
    return { tone: 'cold', title: 'Carrying it alone', text: 'Nobody who could help knows how bad it is. Maya misses days, stops posting her models, and tells everyone she is fine.' }
  }
  const who = poster(story)
  if (o.aware >= 55)
    return { tone: 'warm', title: 'He saw the person', text: `${who === 'Leo' ? 'Leo posted it, then' : 'Leo did not post it, and'} he chose to repair what he could. He lost a laugh and kept something harder to name.` }
  if (o.aware >= 30)
    return { tone: 'mixed', title: 'Half a step', text: 'Leo knows it went too far. He has not yet done the uncomfortable part: saying so where the others can hear.' }
  return { tone: 'cold', title: 'Still “just a joke”', text: 'Leo keeps the laugh and the story that it was nothing. The next photo will be easier to post.' }
}
