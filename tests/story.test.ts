/**
 * Unit tests for the story layer (no browser, no three.js).
 *
 *   npm test
 *
 * They walk every possible combination of decisions on both sides and check
 * that the shared world never breaks, whatever the visitor chooses.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BEATS, beatAtStop, poster } from '../src/story/scenario.ts'
import { BASELINE, complete, ending, outcome, played } from '../src/story/outcome.ts'
import { CHAR_IDS, PEOPLE } from '../src/story/characters.ts'
import { talkFor } from '../src/story/talk.ts'
import { emptyStory } from '../src/story/types.ts'
import type { Line, Side, Story } from '../src/story/types.ts'
import { STAGES, LIGHTS } from '../src/world/staging.ts'
import { ROUTE, STOPS } from '../src/world/route.ts'
import { PARTS, RISKS, CUES } from '../src/data/exhibit.ts'
import { SOURCES, STATS } from '../src/data/evidence.ts'

const SIDES: Side[] = ['maya', 'leo']
const SPEAKERS = new Set<string>([...CHAR_IDS, 'inner', 'narrator', 'chat'])

/** Every complete story: each side picks one option in each of the four moments. */
function allStories(): Story[] {
  let stories: Story[] = [emptyStory()]
  for (const beat of BEATS) {
    for (const side of SIDES) {
      const next: Story[] = []
      for (const s of stories) {
        for (const c of beat.sides[side].choices(s)) {
          next.push({ ...s, [side]: { ...s[side], [beat.id]: c.id } } as Story)
        }
      }
      stories = next
    }
  }
  return stories
}

function checkLines(lines: Line[], where: string) {
  assert.ok(lines.length > 0, `${where}: no lines`)
  for (const l of lines) {
    assert.ok(SPEAKERS.has(l.who), `${where}: unknown speaker ${l.who}`)
    assert.ok(l.text.trim().length > 0, `${where}: empty line`)
    if (l.who === 'chat') assert.ok(l.from, `${where}: chat line without a sender`)
    for (const id of Object.keys(l.cue ?? {})) assert.ok(id in PEOPLE, `${where}: cue for unknown character ${id}`)
  }
}

test('four moments, each playable from both sides, each at its own stop', () => {
  assert.equal(BEATS.length, 4)
  assert.equal(new Set(BEATS.map((b) => b.stop)).size, 4)
  for (const b of BEATS) {
    assert.ok(STOPS.some((s) => s.id === b.stop), `${b.id}: stop ${b.stop} is on the route`)
    assert.equal(beatAtStop(b.stop), b)
    assert.ok(STAGES[b.stop], `${b.id}: characters are staged at ${b.stop}`)
    for (const side of SIDES) assert.ok(b.sides[side].prompt.length > 0)
  }
})

test('every moment offers distinct, well-formed choices in every reachable world', () => {
  const stories = allStories()
  assert.equal(stories.length, 3 ** 7 * 4, 'three options per moment and side, four for Maya at the post')
  const partial: Story[] = [emptyStory(), ...stories.filter((_, i) => i % 97 === 0)]
  for (const s of [...partial, ...stories.slice(0, 400)]) {
    for (const b of BEATS) {
      assert.ok(b.fact(s).length > 0)
      for (const side of SIDES) {
        checkLines(b.sides[side].intro(s), `${b.id}/${side}/intro`)
        const choices = b.sides[side].choices(s)
        assert.ok(choices.length === 3 || choices.length === 4)
        assert.equal(new Set(choices.map((c) => c.id)).size, choices.length)
        for (const c of choices) {
          assert.ok(c.label && c.summary, `${b.id}/${side}/${c.id}: label and summary`)
          assert.ok(['harm', 'avoid', 'care'].includes(c.tone))
          checkLines(c.result, `${b.id}/${side}/${c.id}`)
        }
      }
    }
  }
})

test('choices have different consequences, and harm is never the rewarded path', () => {
  for (const b of BEATS) {
    for (const side of SIDES) {
      const choices = b.sides[side].choices(emptyStory())
      const sig = new Set(choices.map((c) => JSON.stringify(c.effects)))
      assert.equal(sig.size, choices.length, `${b.id}/${side}: each choice changes the world differently`)
      for (const c of choices) {
        if (c.tone !== 'harm') continue
        const well = c.effects.well ?? 0
        const host = c.effects.host ?? 0
        assert.ok(well <= 0, `${b.id}/${side}/${c.id}: a harmful choice must not raise Maya's wellbeing`)
        assert.ok(host >= 0, `${b.id}/${side}/${c.id}: a harmful choice must not calm the chat`)
      }
    }
  }
})

test('the meters stay within 0–100 and start from the baseline', () => {
  assert.deepEqual(outcome(emptyStory()), BASELINE)
  for (const s of allStories()) {
    const o = outcome(s)
    for (const v of Object.values(o)) assert.ok(v >= 0 && v <= 100)
  }
})

test('all three endings are reachable on both sides, and only when a side is finished', () => {
  const seen: Record<Side, Set<string>> = { maya: new Set(), leo: new Set() }
  for (const s of allStories()) {
    for (const side of SIDES) {
      assert.ok(complete(s, side))
      seen[side].add(ending(s, side)!.tone)
    }
  }
  for (const side of SIDES) assert.deepEqual([...seen[side]].sort(), ['cold', 'mixed', 'warm'])
  const half: Story = { maya: { photo: 'ask' }, leo: {} }
  assert.equal(played(half, 'maya'), 1)
  assert.equal(ending(half, 'maya'), null)
  assert.equal(ending(half, 'leo'), null)
})

test('one shared world: what one side does changes what the other side lives', () => {
  const base = emptyStory()
  const refused: Story = { maya: {}, leo: { post: 'refuse' } }
  assert.equal(poster(base), 'Leo')
  assert.equal(poster(refused), 'Theo')
  const post = BEATS.find((b) => b.id === 'post')!
  const text = (s: Story) => JSON.stringify(post.sides.maya.intro(s))
  assert.notEqual(text(base), text(refused), 'Maya sees a different sender when Leo refuses to post')

  const morning = BEATS.find((b) => b.id === 'morning')!
  const repaired: Story = { maya: {}, leo: { pileon: 'repair' } }
  assert.notEqual(JSON.stringify(morning.sides.maya.intro(base)), JSON.stringify(morning.sides.maya.intro(repaired)), 'Leo repairing changes Maya’s morning')
  const reported: Story = { maya: { morning: 'report' }, leo: {} }
  assert.notEqual(JSON.stringify(morning.sides.leo.intro(base)), JSON.stringify(morning.sides.leo.intro(reported)), 'Maya reporting changes Leo’s morning')

  const kind: Story = { maya: { photo: 'ask', post: 'evidence', pileon: 'tell', morning: 'report' }, leo: { photo: 'help', post: 'refuse', pileon: 'repair', morning: 'apologise' } }
  const cruel: Story = { maya: { photo: 'leave', post: 'angry', pileon: 'pretend', morning: 'home' }, leo: { photo: 'send', post: 'caption', pileon: 'joke', morning: 'blame' } }
  assert.ok(outcome(kind).well > outcome(cruel).well)
  assert.ok(outcome(kind).host < outcome(cruel).host)
  assert.ok(outcome(cruel).well < BASELINE.well, 'the harmful path leaves Maya worse off than the start')
})

test('everyone can be talked to from every perspective', () => {
  for (const id of CHAR_IDS) {
    for (const p of ['observer', 'maya', 'leo'] as const) {
      const t = talkFor(id, p)
      assert.ok(t, `${id} as ${p}`)
      assert.ok(JSON.stringify(t).length > 40)
    }
  }
})

test('the route, the staging and the light cover every stop', () => {
  const routeStops = ROUTE.filter((w) => w.stop).map((w) => w.stop)
  assert.deepEqual(routeStops, STOPS.map((s) => s.id))
  for (const s of STOPS) {
    assert.ok(LIGHTS[s.id], `light for ${s.id}`)
    assert.ok(CUES[s.id], `presenter cue for ${s.id}`)
  }
  for (const [stop, stage] of Object.entries(STAGES)) {
    for (const id of CHAR_IDS) assert.ok(stage!.base[id], `${id} has a place at ${stop}`)
  }
})

test('the exhibit is honest: labelled parts, answered risks, linked sources', () => {
  for (const status of ['built', 'simulated', 'proposed']) assert.ok(PARTS.some((p) => p.status === status), status)
  for (const r of RISKS) assert.ok(r.risk && r.reduce.length > 20)
  for (const [key, src] of Object.entries(SOURCES)) assert.match(JSON.stringify(src), /https?:\/\//, `${key} has a link`)
  assert.ok(STATS.length >= 3)
})
