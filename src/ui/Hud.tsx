import { useEffect, useState } from 'react'
import { cityDirector } from '../state/director.ts'
import type { ReactNode } from 'react'
import { CUES, DEFENCE } from '../data/exhibit.ts'
import { director } from '../state/director.ts'
import { restart, startBeat } from '../state/runner.ts'
import { store, useStore } from '../state/store.ts'
import { PEOPLE } from '../story/characters.ts'
import { outcome, played } from '../story/outcome.ts'
import { BEATS, beatAtStop } from '../story/scenario.ts'
import type { Perspective, Side } from '../story/types.ts'
import { STOPS } from '../world/route.ts'
import { setSound, tone } from './sound.ts'

const other = (s: Side): Side => (s === 'maya' ? 'leo' : 'maya')

export function TopBar() {
  const stop = useStore((s) => s.stop)
  const perspective = useStore((s) => s.perspective)
  const paused = useStore((s) => s.paused)
  const sound = useStore((s) => s.sound)
  const menu = useStore((s) => s.menu)
  const reduced = useStore((s) => s.reduced)
  const bigText = useStore((s) => s.bigText)
  const presenter = useStore((s) => s.presenter)
  const realPeople = useStore((s) => s.realPeople)
  const info = STOPS[stop]
  const setP = (p: Perspective) => {
    store.set({ perspective: p })
    tone('step')
  }
  return (
    <header className="top">
      <div className="brand">
        <span className="brand-dot" aria-hidden="true" />
        <div>
          <strong>Empathy Engine</strong>
          <span className="where" aria-live="polite">{info.place} · {info.clock}</span>
        </div>
      </div>

      <div className="persp" role="group" aria-label="Whose day you are living">
        {(['observer', 'maya', 'leo'] as Perspective[]).map((p) => (
          <button key={p} type="button" className={`persp-btn p-${p}`} aria-pressed={perspective === p} onClick={() => setP(p)}>
            <span className="persp-dot" aria-hidden="true" />
            <span>
              {p === 'observer' ? 'Observer' : PEOPLE[p].name}
              <small>{p === 'observer' ? 'watch' : p === 'maya' ? 'it happens to her' : 'he sends it'}</small>
            </span>
          </button>
        ))}
      </div>

      <div className="tools">
        <button type="button" className="tool" aria-pressed={paused} onClick={() => store.set({ paused: !paused })} aria-label={paused ? 'Resume' : 'Pause'}>
          {paused ? '▶' : '❙❙'}
        </button>
        <button type="button" className="tool wide" aria-pressed={sound} onClick={() => { setSound(!sound); store.set({ sound: !sound }) }}>
          {sound ? 'Sound on' : 'Sound off'}
        </button>
        {realPeople && (
          <button type="button" className="tool wide go-city" title="Fly freely, become a person and talk with AI characters" onClick={() => { store.set({ menu: false }); cityDirector.enter(true) }}>
            Living city · AI chat
          </button>
        )}
        <button type="button" className="tool wide" aria-expanded={menu} onClick={() => store.set({ menu: !menu })}>Menu</button>
        {menu && (
          <div className="menu" role="dialog" aria-label="Menu">
            <label><input type="checkbox" checked={reduced} onChange={(e) => store.set({ reduced: e.target.checked })} /> Reduce motion</label>
            <label><input type="checkbox" checked={bigText} onChange={(e) => store.set({ bigText: e.target.checked })} /> Larger text</label>
            <label><input type="checkbox" checked={presenter} onChange={(e) => store.set({ presenter: e.target.checked })} /> Presenter mode (P)</label>
            <button type="button" onClick={() => store.set({ help: true, menu: false })}>How to move and interact</button>
            <button type="button" onClick={() => store.set({ panel: 'people', menu: false })}>The seven people</button>
            {realPeople && <button type="button" onClick={() => { store.set({ menu: false }); cityDirector.enter(true) }}>Explore the living city</button>}
            <button type="button" className="danger" onClick={restart}>Restart the experience</button>
          </div>
        )}
      </div>
    </header>
  )
}

/** The route as a rail of stops: shows where you are and lets you jump. */
export function Rail() {
  const stop = useStore((s) => s.stop)
  const progress = useStore((s) => s.progress)
  const story = useStore((s) => s.story)
  return (
    <nav className="rail" aria-label="Places on the route">
      <div className="rail-line" aria-hidden="true"><i style={{ height: `${progress * 100}%` }} /></div>
      <ol>
        {STOPS.map((s, i) => {
          const beat = beatAtStop(s.id)
          return (
            <li key={s.id}>
              <button type="button" className="rail-stop" aria-current={i === stop ? 'step' : undefined} onClick={() => { director.goStop(i); tone('step') }} aria-label={`Go to ${s.name}, ${s.place}`}>
                <span className="rail-dot" aria-hidden="true">
                  {beat && <i className={`pip maya ${story.maya[beat.id] ? 'on' : ''}`} />}
                  {beat && <i className={`pip leo ${story.leo[beat.id] ? 'on' : ''}`} />}
                </span>
                <span className="rail-name">{s.name}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export function Meters() {
  const story = useStore((s) => s.story)
  const any = played(story, 'maya') + played(story, 'leo') > 0
  if (!any) return null
  const o = outcome(story)
  const rows: [string, number, string][] = [
    ['Maya’s wellbeing', o.well, 'warm'],
    ['People around Maya', o.support, 'warm'],
    ['Leo’s awareness', o.aware, 'warm'],
    ['Chat hostility', o.host, 'cold'],
  ]
  return (
    <div className="meters" aria-label="State of the shared world">
      {rows.map(([label, value, kind]) => (
        <div key={label} className={`meter ${kind}`}>
          <span>{label}</span>
          <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}><i style={{ width: `${value}%` }} /></div>
        </div>
      ))}
    </div>
  )
}

/** What this stop offers. It appears when the drone arrives. */
export function StopCard() {
  const stop = useStore((s) => s.stop)
  const arrived = useStore((s) => s.arrived)
  const perspective = useStore((s) => s.perspective)
  const story = useStore((s) => s.story)
  const info = STOPS[stop]
  const beat = beatAtStop(info.id)
  const next = stop < STOPS.length - 1 ? () => director.goStop(stop + 1) : null
  const prev = stop > 0 ? () => director.goStop(stop - 1) : null

  const sideButton = (side: Side, primary: boolean) => {
    if (!beat) return null
    const done = story[side][beat.id]
    return (
      <button key={side} type="button" className={`btn ${primary ? 'primary' : ''} side-${side}`} onClick={() => startBeat(beat.id, side)}>
        {done ? `Replay as ${PEOPLE[side].name}` : `Live it as ${PEOPLE[side].name}`}
        {done && <span className="tick" aria-label="played">✓</span>}
      </button>
    )
  }

  let actions: ReactNode = null
  if (info.id === 'arrival') actions = <button type="button" className="btn primary" onClick={() => director.goStop(1)}>Fly down into the town</button>
  else if (info.id === 'street') actions = <button type="button" className="btn primary" onClick={() => store.set({ panel: 'problem' })}>See the evidence</button>
  else if (info.id === 'gate')
    actions = (
      <>
        <button type="button" className="btn" onClick={() => store.set({ panel: 'people' })}>Meet the seven people</button>
        <button type="button" className="btn primary side-maya" onClick={() => { store.set({ perspective: 'maya' }); director.goStop(stop + 1) }}>Live it as Maya</button>
        <button type="button" className="btn primary side-leo" onClick={() => { store.set({ perspective: 'leo' }); director.goStop(stop + 1) }}>Live it as Leo</button>
      </>
    )
  else if (beat) {
    const mine: Side = perspective === 'observer' ? 'maya' : perspective
    const first: Side = story[mine][beat.id] && !story[other(mine)][beat.id] ? other(mine) : mine
    actions = <>{sideButton(first, true)}{sideButton(other(first), false)}</>
  } else if (info.id === 'pavilion') actions = <button type="button" className="btn primary" onClick={() => store.set({ panel: 'solution' })}>Open the 2050 solution</button>
  else if (info.id === 'reflection') actions = <button type="button" className="btn primary" onClick={() => store.set({ panel: 'reflect' })}>Open the reflection</button>

  const bothDone = beat && story.maya[beat.id] && story.leo[beat.id]
  return (
    <section className={`card ${arrived ? 'is-in' : ''}`} aria-live="polite" aria-label={info.name}>
      <p className="eyebrow">{beat ? `Moment ${BEATS.indexOf(beat) + 1} of 4 · ${beat.clock}` : `${info.place}`}</p>
      <h2>{beat ? beat.title : info.name}</h2>
      <p className="card-text">{beat ? beat.fact(story) : info.blurb}</p>
      {beat && <p className="card-hint">{bothDone ? 'You have lived this moment from both sides.' : 'One event. Two people. Choose who you are.'}</p>}
      {info.id === 'gate' && <p className="card-hint">Tip: point at anyone with a name and click to talk to them.</p>}
      <div className="card-actions">{actions}</div>
      <div className="card-nav">
        <button type="button" className="link" onClick={prev ?? undefined} disabled={!prev}>← Back</button>
        <span className="scroll-hint" aria-hidden="true">scroll to fly</span>
        <button type="button" className="link" onClick={next ?? undefined} disabled={!next}>Next stop →</button>
      </div>
    </section>
  )
}

export function Help() {
  const open = useStore((s) => s.help)
  if (!open) return null
  const rows: [string, string][] = [
    ['Scroll wheel / two-finger swipe', 'Fly forwards and backwards along the route'],
    ['↑ ↓ or W S', 'Fly without a wheel'],
    ['Page Down / Page Up, or the rail on the right', 'Jump to the next or previous stop'],
    ['Point and click a named person', 'Talk to them. Tab also reaches every name'],
    ['Observer · Maya · Leo (top of screen)', 'Choose whose day you live. The town stays the same'],
    ['Space or Enter', 'Next line of a conversation. 1 to 4 pick a choice'],
    ['Esc', 'Leave a conversation or close a panel'],
    ['Space (in the city)', 'Pause and resume'],
    ['P · M · H', 'Presenter mode · sound · this help'],
  ]
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="How to move and interact">
      <div className="sheet small" data-scroll>
        <h2>How to move and interact</h2>
        <dl className="keys">
          {rows.map(([k, d]) => (
            <div key={k}><dt>{k}</dt><dd>{d}</dd></div>
          ))}
        </dl>
        <button type="button" className="btn primary" autoFocus onClick={() => store.set({ help: false })}>Got it</button>
      </div>
    </div>
  )
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** For the group presenting: a timer, what to say here, and prepared answers. */
export function Presenter() {
  const on = useStore((s) => s.presenter)
  const stop = useStore((s) => s.stop)
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [qa, setQa] = useState(false)
  useEffect(() => {
    if (!running) return
    const started = Date.now() - elapsed * 1000
    const id = window.setInterval(() => setElapsed((Date.now() - started) / 1000), 250)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  if (!on) return null
  const cue = CUES[STOPS[stop].id]
  const late = running && elapsed > cue.leaveBy
  return (
    <aside className="presenter" aria-label="Presenter notes">
      <div className="presenter-row">
        <strong className={`timer ${late ? 'late' : ''}`} aria-label="Elapsed time">{fmt(elapsed)}</strong>
        <span className="leave">leave by {fmt(cue.leaveBy)} · tour ends 6:45</span>
        <button type="button" className="link" onClick={() => setRunning(!running)}>{running ? 'Stop' : 'Start'}</button>
        <button type="button" className="link" onClick={() => { setRunning(false); setElapsed(0) }}>Reset</button>
        <button type="button" className="link" aria-expanded={qa} onClick={() => setQa(!qa)}>Defence Q&amp;A</button>
      </div>
      <p className="cue">{cue.say}</p>
      {qa && (
        <div className="qa" data-scroll>
          {DEFENCE.map((d) => (
            <details key={d.q}>
              <summary>{d.q}</summary>
              <p>{d.a}</p>
            </details>
          ))}
        </div>
      )}
    </aside>
  )
}
