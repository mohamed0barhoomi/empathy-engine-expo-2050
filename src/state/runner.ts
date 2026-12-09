/**
 * The dialogue engine. It plays a list of lines, stops at a choice, plays the
 * consequence, and records the decision in the shared story. It knows nothing
 * about how lines are drawn.
 */
import { PEOPLE } from '../story/characters.ts'
import { beatById } from '../story/scenario.ts'
import { talkFor } from '../story/talk.ts'
import type { BeatId, CharId, Line, Side } from '../story/types.ts'
import { director } from './director.ts'
import { stopIndex } from '../world/route.ts'
import { store } from './store.ts'
import type { ChatMsg, Scene } from './store.ts'

const CAST: Record<BeatId, CharId[]> = {
  photo: ['maya', 'leo', 'theo', 'sami'],
  post: ['maya', 'leo', 'theo'],
  pileon: ['maya', 'sami', 'leo', 'theo'],
  morning: ['maya', 'okafor', 'leo'],
}

/** Show the effects of the line the scene is currently on. */
function present(scene: Scene) {
  const line: Line | undefined = scene.lines[scene.index]
  if (!line) return
  if (line.cue) director.cue(line.cue)
  const s = store.get()
  if (line.who === 'chat') {
    const me = scene.side ? PEOPLE[scene.side].name : ''
    const msg: ChatMsg = { from: line.from ?? '', text: line.text, mine: line.from === me }
    store.set({ chat: [...s.chat, msg] })
    director.speak(null)
  } else if (line.who === 'inner') {
    director.speak(null)
  } else if (line.who === 'narrator') {
    director.speak(null)
  } else {
    director.speak(line.who)
  }
}

function open(scene: Scene, cast: CharId[]) {
  store.set({ scene, panel: null, chat: scene.kind === 'beat' ? [] : store.get().chat, menu: false })
  director.focus(cast)
  present(scene)
}

export function startBeat(id: BeatId, side: Side) {
  const beat = beatById(id)
  const s = store.get()
  if (s.perspective !== side) store.set({ perspective: side })
  if (s.stop !== stopIndex(beat.stop)) director.goStop(stopIndex(beat.stop), true)
  // a cut to the close shot: everyone is on their mark when it starts
  director.restage(true)
  const story = store.get().story
  const part = beat.sides[side]
  open(
    {
      kind: 'beat', title: beat.title, beat: id, side,
      lines: part.intro(story), index: 0, phase: 'lines',
      prompt: part.prompt, choices: part.choices(story), asked: [],
    },
    // the played character first: the camera returns to them between speakers
    [side, ...CAST[id].filter((c) => c !== side)],
  )
}

export function startTalk(id: CharId) {
  const s = store.get()
  if (s.scene) return
  const talk = talkFor(id, s.perspective)
  const cast: CharId[] = s.perspective !== 'observer' && s.perspective !== id ? [id, s.perspective] : [id]
  open(
    { kind: 'talk', title: PEOPLE[id].name, char: id, lines: talk.open, index: 0, phase: 'lines', options: talk.options, asked: [] },
    cast,
  )
}

/** Next line, or on to the choice when the lines run out. */
export function advance() {
  const scene = store.get().scene
  if (!scene) return
  if (scene.phase === 'choose') return
  if (scene.phase === 'end') return closeScene()
  if (scene.index < scene.lines.length - 1) {
    const next = { ...scene, index: scene.index + 1 }
    store.set({ scene: next })
    present(next)
    return
  }
  director.speak(null)
  if (scene.phase === 'lines') store.set({ scene: { ...scene, phase: 'choose' } })
  else if (scene.kind === 'talk') store.set({ scene: { ...scene, phase: 'choose' } })
  else store.set({ scene: { ...scene, phase: 'end' } })
}

/** Pick a story choice (by id) or a free-chat question (by index). */
export function choose(key: string | number) {
  const scene = store.get().scene
  if (!scene || scene.phase !== 'choose') return
  if (scene.kind === 'beat') {
    const choice = scene.choices?.find((c) => c.id === key)
    if (!choice || !scene.beat || !scene.side) return
    const story = store.get().story
    const next: Scene = { ...scene, lines: choice.result, index: 0, phase: 'result', picked: choice }
    store.set({
      story: { ...story, [scene.side]: { ...story[scene.side], [scene.beat]: choice.id } },
      scene: next,
    })
    present(next)
    return
  }
  const option = typeof key === 'number' ? scene.options?.[key] : undefined
  if (!option) return
  const next: Scene = { ...scene, lines: option.a, index: 0, phase: 'result', asked: [...scene.asked, key as number] }
  store.set({ scene: next })
  present(next)
}

export function closeScene() {
  if (!store.get().scene) return
  store.set({ scene: null })
  director.speak(null)
  director.focus(null)
}

/** Forget every decision and fly back to the start. */
export function restart() {
  store.reset()
  director.speak(null)
  director.focus(null)
  director.goStop(0, true)
  director.restage()
}
