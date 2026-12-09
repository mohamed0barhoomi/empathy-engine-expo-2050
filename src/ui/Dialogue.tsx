import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { director } from '../state/director.ts'
import { advance, choose, closeScene, startBeat } from '../state/runner.ts'
import { useStore } from '../state/store.ts'
import { PEOPLE } from '../story/characters.ts'
import { BEATS } from '../story/scenario.ts'
import type { Effects, Side } from '../story/types.ts'
import { STOPS, stopIndex } from '../world/route.ts'

const EFFECT_LABEL: Record<keyof Effects, string> = {
  well: 'Maya’s wellbeing',
  host: 'Chat hostility',
  aware: 'Leo’s awareness',
  support: 'People around Maya',
}

/** The fictional class chat, shown as a phone while a story moment plays. */
function Phone() {
  const chat = useStore((s) => s.chat)
  const scene = useStore((s) => s.scene)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [chat.length])
  if (!scene || scene.kind !== 'beat' || chat.length === 0) return null
  return (
    <aside className="phone" aria-label="Class group chat, fictional">
      <div className="phone-head">
        <strong>Year 10B</strong>
        <span>24 members · fictional</span>
      </div>
      <div className="phone-body" data-scroll aria-live="polite">
        {chat.map((m, i) => (
          <div key={i} className={`msg ${m.mine ? 'mine' : ''}`}>
            {!m.mine && <b>{m.from}</b>}
            <span>{m.text}</span>
          </div>
        ))}
        <div ref={end} />
      </div>
    </aside>
  )
}

export function Dialogue() {
  const scene = useStore((s) => s.scene)
  const stop = useStore((s) => s.stop)
  const panel = useRef<HTMLDivElement>(null)
  const phase = scene?.phase
  const index = scene?.index
  useEffect(() => {
    // keep keyboard focus inside the conversation as it moves on
    const el = panel.current?.querySelector<HTMLElement>('[data-focus]')
    el?.focus()
  }, [phase, index, scene?.beat, scene?.char])
  if (!scene) return null

  const line = scene.lines[scene.index]
  const side = scene.side
  const speaker =
    line.who === 'inner' ? `${PEOPLE[side ?? 'maya'].name} · thinking`
    : line.who === 'narrator' ? ''
    : line.who === 'chat' ? `Phone · ${line.from}`
    : PEOPLE[line.who].name
  const role = line.who !== 'inner' && line.who !== 'narrator' && line.who !== 'chat' ? PEOPLE[line.who].role : ''

  let body: ReactNode
  if (phase === 'choose' && scene.kind === 'beat') {
    body = (
      <>
        <p className="prompt">{scene.prompt}</p>
        <ol className="choices">
          {scene.choices!.map((c, i) => (
            <li key={c.id}>
              <button type="button" className="choice" data-focus={i === 0 ? '' : undefined} onClick={() => choose(c.id)}>
                <kbd>{i + 1}</kbd>
                <span>{c.label}</span>
              </button>
            </li>
          ))}
        </ol>
      </>
    )
  } else if (phase === 'choose') {
    body = (
      <>
        <p className="prompt">{scene.asked.length ? 'Anything else?' : 'What do you want to say?'}</p>
        <ol className="choices">
          {scene.options!.map((o, i) => (
            <li key={o.q}>
              <button type="button" className={`choice ${scene.asked.includes(i) ? 'asked' : ''}`} data-focus={i === 0 ? '' : undefined} onClick={() => choose(i)}>
                <kbd>{i + 1}</kbd>
                <span>{o.q}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="choice leave" onClick={closeScene}>
              <kbd>Esc</kbd>
              <span>Return to the city</span>
            </button>
          </li>
        </ol>
      </>
    )
  } else if (phase === 'end' && scene.picked && side && scene.beat) {
    const otherSide: Side = side === 'maya' ? 'leo' : 'maya'
    const beat = BEATS.find((b) => b.id === scene.beat)!
    const effects = Object.entries(scene.picked.effects) as [keyof Effects, number][]
    const nextStop = stopIndex(beat.stop) + 1
    return (
      <>
      <Phone />
      <div className="dialogue end" ref={panel} role="dialog" aria-label="What your choice did">
        <p className="eyebrow">{beat.title} · as {PEOPLE[side].name}</p>
        <p className="line">You {scene.picked.summary}.</p>
        <ul className="effects">
          {effects.length === 0 && <li className="flat">Nothing changed. That is a result too.</li>}
          {effects.map(([k, n]) => {
            const good = k === 'host' ? n < 0 : n > 0
            return <li key={k} className={good ? 'good' : 'bad'}>{EFFECT_LABEL[k]} {n > 0 ? '+' : '−'}{Math.abs(n)}</li>
          })}
        </ul>
        <div className="end-actions">
          <button type="button" className={`btn primary side-${otherSide}`} data-focus="" onClick={() => startBeat(beat.id, otherSide)}>
            Now live the same moment as {PEOPLE[otherSide].name}
          </button>
          <button type="button" className="btn" onClick={() => { closeScene(); director.goStop(nextStop) }}>
            Fly on to {STOPS[nextStop].name.toLowerCase()} →
          </button>
          <button type="button" className="link" onClick={closeScene}>Stay here</button>
        </div>
      </div>
      </>
    )
  } else {
    body = (
      <>
        <p className={`line who-${line.who}`} key={`${phase}-${index}`}>{line.text}</p>
        <button type="button" className="continue" data-focus="" onClick={advance}>
          Continue <kbd>Space</kbd>
        </button>
      </>
    )
  }

  return (
    <>
      <div className="letterbox top" aria-hidden="true" />
      <div className="letterbox bottom" aria-hidden="true" />
      <Phone />
      <div className={`dialogue kind-${line.who === 'inner' ? 'inner' : line.who === 'narrator' ? 'narrator' : 'speech'}`} ref={panel} role="dialog" aria-label={scene.title}>
        <div className="dialogue-head">
          <p className="eyebrow">
            {scene.kind === 'beat' ? `${scene.title} · you are ${PEOPLE[side!].name}` : `Talking to ${scene.title}`}
            <span className="at"> · {STOPS[stop].place}</span>
          </p>
          <button type="button" className="link" onClick={closeScene} aria-label="Leave this conversation">Leave ✕</button>
        </div>
        {phase !== 'choose' && speaker && (
          <p className="speaker">{speaker}{role && <small> · {role}</small>}</p>
        )}
        <div aria-live="polite">{body}</div>
      </div>
    </>
  )
}
