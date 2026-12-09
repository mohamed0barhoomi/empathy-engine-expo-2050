import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CONSEQUENCES, GAPS, PERSPECTIVE_EVIDENCE, SOURCES, STATS } from '../data/evidence.ts'
import type { Source } from '../data/evidence.ts'
import { AFFECTED, BENEFITS, DEFINITION, HOW_IT_WORKS, LIMITS, PARTS, POLL, QUESTIONS, RISKS, STATUS_LABEL } from '../data/exhibit.ts'
import { director } from '../state/director.ts'
import { restart } from '../state/runner.ts'
import { store, useStore } from '../state/store.ts'
import { CHAR_IDS, PEOPLE } from '../story/characters.ts'
import { chosen, ending, outcome, played } from '../story/outcome.ts'
import { BEATS } from '../story/scenario.ts'
import type { Side } from '../story/types.ts'
import { stopIndex } from '../world/route.ts'

const Cite = ({ s }: { s: Source }) => (
  <a className="cite" href={s.url} target="_blank" rel="noreferrer noopener">{s.short} ↗</a>
)

function Sheet({ title, kicker, children }: { title: string; kicker: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <div className="overlay side" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet" data-scroll tabIndex={-1} ref={ref}>
        <div className="sheet-head">
          <div>
            <p className="eyebrow">{kicker}</p>
            <h2>{title}</h2>
          </div>
          <button type="button" className="btn" onClick={() => store.set({ panel: null })}>Back to the city ✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

function Problem() {
  const [pick, setPick] = useState(0)
  const stat = STATS[pick]
  return (
    <Sheet kicker="Today’s problem · Alder Street" title="It is happening on ordinary streets">
      <p className="lead">{DEFINITION}</p>
      <h3>Evidence that it exists</h3>
      <div className="stat-tabs" role="tablist" aria-label="Statistics">
        {STATS.map((s, i) => (
          <button key={s.id} type="button" role="tab" aria-selected={i === pick} className="stat-tab" onClick={() => setPick(i)}>{s.figure}</button>
        ))}
      </div>
      <div className="stat" role="tabpanel">
        <p className="stat-claim"><strong>{stat.figure}</strong> {stat.claim}</p>
        <div className="class30" aria-label={`${stat.of30} of 30 students`}>
          {Array.from({ length: 30 }, (_, i) => <i key={i} className={i < stat.of30 ? 'on' : ''} />)}
        </div>
        <p>{stat.detail}</p>
        <p className="caveat">{stat.caveat} <Cite s={stat.source} /></p>
      </div>
      <h3>What it costs</h3>
      <ul className="plain">
        {CONSEQUENCES.map((c) => <li key={c.text}>{c.text} <Cite s={c.source} /></li>)}
      </ul>
      <h3>Who is affected</h3>
      <div className="trio">
        {AFFECTED.map((a) => <div key={a.who}><strong>{a.who}</strong><p>{a.text}</p></div>)}
      </div>
      <h3>Why today’s tools are not enough <small>(our reasoning)</small></h3>
      <ul className="plain">
        {GAPS.map((g) => <li key={g.title}><strong>{g.title}</strong> {g.text}</li>)}
        <li><strong>Lessons</strong> tell you it hurts. They do not let you feel the phone light up.</li>
      </ul>
      <button type="button" className="btn primary" onClick={() => { store.set({ panel: null }); director.goStop(stopIndex('gate')) }}>Fly on to the school gate →</button>
    </Sheet>
  )
}

function People() {
  return (
    <Sheet kicker="The cast · all fictional" title="Seven people, one class chat">
      <p className="lead">Each of them is in the town right now. Point at a name and click to talk. What they say depends on whether you are an observer, Maya or Leo.</p>
      <div className="people">
        {CHAR_IDS.map((id) => {
          const p = PEOPLE[id]
          return (
            <article key={id} className="person">
              <span className="avatar" style={{ background: p.look.top }} aria-hidden="true">{p.name.replace('Mr ', '').replace('Ms ', '')[0]}</span>
              <div>
                <h3>{p.name} <small>{p.role}</small></h3>
                <p>{p.bio}</p>
                <p className="ties">{p.ties}</p>
              </div>
            </article>
          )
        })}
      </div>
    </Sheet>
  )
}

function Solution() {
  return (
    <Sheet kicker="The 2050 solution · Engine pavilion" title="A place to practise being someone else">
      <p className="lead">The Empathy Engine is a shared virtual town that a class enters together. Each student lives one incident twice: as the person it happens to, and as the person who causes it. Then they talk about it with an adult.</p>
      <ol className="steps">
        {HOW_IT_WORKS.map((s) => <li key={s}>{s}</li>)}
      </ol>

      <h3>How it works, and what is real today</h3>
      <div className="legend">
        <span className="tagline built">Built in this prototype</span>
        <span className="tagline simulated">Simulated</span>
        <span className="tagline proposed">Proposed for 2050</span>
      </div>
      <div className="parts">
        {PARTS.map((p) => (
          <article key={p.title} className={`part ${p.status}`}>
            <span className={`tagline ${p.status}`}>{STATUS_LABEL[p.status]}</span>
            <h4>{p.title}</h4>
            <p>{p.text}</p>
          </article>
        ))}
      </div>

      <h3>Does living someone’s situation change people? What research says</h3>
      <ul className="plain">
        {PERSPECTIVE_EVIDENCE.map((e) => (
          <li key={e.source.id} className={e.kind}><strong>{e.kind === 'for' ? 'For: ' : 'Against: '}</strong>{e.text} <Cite s={e.source} /></li>
        ))}
      </ul>

      <h3>Benefits</h3>
      <ul className="plain two">{BENEFITS.map((b) => <li key={b}>{b}</li>)}</ul>

      <h3>Risks, and how to reduce them</h3>
      <div className="risks">
        {RISKS.map((r) => (
          <div key={r.risk} className="risk">
            <p><strong>Risk.</strong> {r.risk}</p>
            <p><strong>Answer.</strong> {r.reduce}</p>
          </div>
        ))}
      </div>

      <h3>Technical limits of what you are looking at</h3>
      <ul className="plain">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>
      <p className="note">The Empathy Engine supports a lesson. It does not replace teachers, counsellors or a school’s reporting system.</p>
      <button type="button" className="btn primary" onClick={() => { store.set({ panel: null }); director.goStop(stopIndex('reflection')) }}>Rise above the town for the reflection →</button>
    </Sheet>
  )
}

const POLL_KEY = 'empathy-engine-city-poll'
function readPoll(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(POLL_KEY) ?? '{}')
  } catch {
    return {}
  }
}

function Poll() {
  const [counts, setCounts] = useState<Record<string, number>>(readPoll)
  const save = (change: (c: Record<string, number>) => Record<string, number>) => {
    // read the stored counts, not this render's copy, so two fast taps both count
    const next = change(readPoll())
    setCounts(next)
    try {
      localStorage.setItem(POLL_KEY, JSON.stringify(next))
    } catch {
      /* private mode: counts are kept for this render only */
    }
  }
  const total = POLL.options.reduce((s, o) => s + (counts[o.id] ?? 0), 0)
  return (
    <div className="poll">
      <h3>{POLL.question}</h3>
      <p className="caveat">Ask the room, then tap once for each raised hand. Counts stay on this device only.</p>
      {POLL.options.map((o) => {
        const n = counts[o.id] ?? 0
        const pct = total ? Math.round((n / total) * 100) : 0
        return (
          <button key={o.id} type="button" className="poll-row" data-poll={o.id} onClick={() => save((c) => ({ ...c, [o.id]: (c[o.id] ?? 0) + 1 }))} aria-label={`${o.label}: ${n} votes. Add one`}>
            <i style={{ width: `${pct}%` }} />
            <span>{o.label}</span>
            <b>{n}{total ? ` · ${pct}%` : ''}</b>
          </button>
        )
      })}
      <div className="poll-foot">
        <span>{total} {total === 1 ? 'answer' : 'answers'}</span>
        <button type="button" className="link" onClick={() => save(() => ({}))}>Clear the poll</button>
      </div>
    </div>
  )
}

function Path({ side }: { side: Side }) {
  const story = useStore((s) => s.story)
  const end = ending(story, side)
  const n = played(story, side)
  return (
    <div className={`path side-${side} ${end ? end.tone : ''}`}>
      <h3>As {PEOPLE[side].name} <small>{n} of 4 moments</small></h3>
      <ol>
        {BEATS.map((b, i) => {
          const c = chosen(story, side, i)
          return (
            <li key={b.id} className={c ? `tone-${c.tone}` : 'todo'}>
              <span>{b.title}</span>
              {c ? `You ${c.summary}.` : <button type="button" className="link" onClick={() => { store.set({ panel: null, perspective: side }); director.goStop(stopIndex(b.stop)) }}>Not lived yet. Go there →</button>}
            </li>
          )
        })}
      </ol>
      {end && (
        <div className="ending">
          <strong>{end.title}</strong>
          <p>{end.text}</p>
        </div>
      )}
    </div>
  )
}

function Reflect() {
  const story = useStore((s) => s.story)
  const o = outcome(story)
  const both = played(story, 'maya') > 0 && played(story, 'leo') > 0
  return (
    <Sheet kicker="Reflection · above Alder Park" title="The same town. Do you see it the same way?">
      <p className="lead">
        {both
          ? 'You lived one incident from two sides. Every choice below changed the same four numbers, because both of them live in the same world.'
          : 'You have lived this story from one side only, or not yet. The Engine works when you live it from both.'}
      </p>
      <div className="paths">
        <Path side="maya" />
        <Path side="leo" />
      </div>
      <div className="totals">
        {([['Maya’s wellbeing', o.well], ['People around Maya', o.support], ['Leo’s awareness', o.aware], ['Chat hostility', o.host]] as [string, number][]).map(([l, n]) => (
          <div key={l}><b>{n}</b><span>{l}</span></div>
        ))}
      </div>

      <h3>Questions to answer out loud</h3>
      <ol className="questions">{QUESTIONS.map((q) => <li key={q}>{q}</li>)}</ol>

      <Poll />

      <blockquote className="closing">Behind every screen there is a person. The Engine cannot make anyone kind. It can let you stand where they stand, once, before you press send.</blockquote>

      <h3>Sources</h3>
      <ul className="sources">
        {Object.values(SOURCES).map((s) => (
          <li key={s.id}>{s.full} <a href={s.url} target="_blank" rel="noreferrer noopener">Open ↗</a></li>
        ))}
      </ul>
      <p className="note">Maya, Leo and everyone in Alder Park are invented. If something like this is happening to you, talk to an adult you trust or a local helpline.</p>
      <button type="button" className="btn" onClick={restart}>Start again from the beginning</button>
    </Sheet>
  )
}

export function Panels() {
  const panel = useStore((s) => s.panel)
  if (panel === 'problem') return <Problem />
  if (panel === 'people') return <People />
  if (panel === 'solution') return <Solution />
  if (panel === 'reflect') return <Reflect />
  return null
}
