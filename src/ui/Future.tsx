/**
 * The 2050 layer of the interface: the dock (Empathy Lens, companion, evening,
 * town), what the companion says, invitations from the town, the town panel
 * and the possible-future card. Every control here does something real; all
 * of it is optional and can be left switched off.
 */
import { useEffect } from 'react'
import { futureOf } from '../ai/talk.ts'
import { INHABITANTS, byId } from '../city/inhabitants.ts'
import { meter, tiesOf } from '../city/society.ts'
import { cityDirector } from '../state/director.ts'
import { store, useStore } from '../state/store.ts'
import { AURA, BOND_COLOR, WAVE_HURT, WAVE_WARM } from '../world/lens.ts'
import { hush } from './voice.ts'

let coachN = 1000
/** The companion says something it worked out from the town's state (not from the AI). */
const coach = (text: string) => {
  if (store.get().companion) store.set({ coach: { text, n: ++coachN } })
}

export const toggleLens = () => {
  const on = !store.get().lens
  store.set({ lens: on })
  if (on) coach('Lens on. The light around each person is what they feel right now. The threads are who they are tied to. Look at someone to see what they are thinking.')
}
export const toggleCompanion = () => {
  const on = !store.get().companion
  store.set({ companion: on, coach: on ? { text: 'I am Luma. I watch what happens between people and tell you what I notice. I never speak for you, and you can switch me off at any time.', n: ++coachN } : null })
}
export const toggleNight = () => store.set({ night: !store.get().night })
export const toggleTown = () => store.set({ townPanel: !store.get().townPanel })

const LEGEND: [string, string][] = [['neutral', 'calm'], ['happy', 'happy'], ['sad', 'sad'], ['afraid', 'afraid, unsteady'], ['angry', 'angry'], ['confident', 'confident']]

export function Dock() {
  const lens = useStore((s) => s.lens)
  const companion = useStore((s) => s.companion)
  const night = useStore((s) => s.night)
  const town = useStore((s) => s.townPanel)
  const m = useStore((s) => meter(s).value)
  const live = useStore((s) => !!s.live)
  return (
    <div className={`dock ${live ? 'in-talk' : ''}`}>
      {lens && (
        <div className="legend" aria-label="What the Empathy Lens shows">
          {LEGEND.map(([k, word]) => <span key={k}><i style={{ background: AURA[k].c }} />{word}</span>)}
          <span><i className="broken" />distress: fading, in pieces</span>
          <span><i className="thread" style={{ background: WAVE_HURT }} />hurt travelling</span>
          <span><i className="thread" style={{ background: WAVE_WARM }} />warmth travelling</span>
          <span className="sep" />
          {(Object.keys(BOND_COLOR) as (keyof typeof BOND_COLOR)[]).map((k) => <span key={k}><i className="thread" style={{ background: BOND_COLOR[k] }} />{k}</span>)}
        </div>
      )}
      <div className="dock-row" role="toolbar" aria-label="2050 tools">
        <button type="button" className="dock-btn lens" aria-pressed={lens} onClick={toggleLens} title="See feelings as light, hidden thoughts, and the ties between people">
          <span className="dock-ico" aria-hidden="true">◐</span>Empathy Lens<kbd>L</kbd>
        </button>
        <button type="button" className="dock-btn" aria-pressed={companion} onClick={toggleCompanion} title="A companion that observes and explains. It never speaks for you.">
          <span className="dock-ico" aria-hidden="true">✦</span>Companion<kbd>C</kbd>
        </button>
        <button type="button" className="dock-btn" aria-pressed={night} onClick={toggleNight} title="Let the day run on to the evening, or back to midday">
          <span className="dock-ico" aria-hidden="true">{night ? '☾' : '☀'}</span>{night ? 'Evening' : 'Midday'}<kbd>N</kbd>
        </button>
        <button type="button" className="dock-btn meter" aria-pressed={town} onClick={toggleTown} title="The town's empathy, what happened today, and what people remember">
          <span className="dock-num" style={{ color: `hsl(${8 + m * 1.1}, 80%, 66%)` }}>{m}</span>Town empathy<kbd>T</kbd>
        </button>
      </div>
    </div>
  )
}

/** What the companion says. It explains; it never chooses for the visitor. */
export function Companion() {
  const on = useStore((s) => s.companion)
  const coachMsg = useStore((s) => s.coach)
  const invite = useStore((s) => s.invite)
  const events = useStore((s) => s.events)
  const live = useStore((s) => !!s.live)
  const last = events[events.length - 1]
  const wave = useStore((s) => s.waves[s.waves.length - 1])
  useEffect(() => {
    // in a conversation the companion's words come from the AI; the panel already lists who it reached
    if (!wave || store.get().live) return
    const from = byId(wave.from).name, to = byId(wave.to).name
    coach(wave.delta < 0
      ? `Watch the red line. ${to} was not part of this, but ${from} is ${wave.note}, so the hurt reached ${to} too (−${-wave.delta}).`
      : `Watch the gold line. ${from} is ${wave.note} to ${to}, so the warmth reached ${to} as well (+${wave.delta}).`)
  }, [wave?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!invite) return
    if (invite.kind === 'witness') coach(`${byId(invite.ids[1]).name}'s light is fading while ${byId(invite.ids[0]).name} talks. You can step in or keep walking. Either way, it is your choice, and the town will notice it.`)
    else coach(`${byId(invite.ids[0]).name} chose you to ask. People usually do that with someone they hope will listen.`)
  }, [invite])
  useEffect(() => {
    if (!last) return
    if (last.kind === 'help' && last.who.length === 3) coach(`${last.text} Nobody asked them to.`)
    else if (last.kind === 'harm' && last.who.length === 2 && last.text.includes('Nobody')) coach(`${last.text} Several people saw it.`)
  }, [last?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!on || !coachMsg) return null
  return (
    <aside className={`coach ${live ? 'in-talk' : ''}`} aria-live="polite" aria-label="Your companion">
      <span className="coach-orb" aria-hidden="true" />
      <div>
        <b>Luma · companion</b>
        <p key={coachMsg.n}>{coachMsg.text}</p>
      </div>
      <button type="button" className="link" aria-label="Dismiss" onClick={() => store.set({ coach: null })}>✕</button>
    </aside>
  )
}

/** Someone, or something happening nearby, asks for the visitor's attention. Saying no is always possible. */
export function InviteCard() {
  const invite = useStore((s) => s.invite)
  const live = useStore((s) => s.live)
  if (!invite || live) return null
  const asked = invite.kind === 'asked'
  return (
    <section className={`invite ${invite.kind}`} role="status">
      <p>{invite.text}</p>
      <div>
        <button type="button" className="btn primary" onClick={() => cityDirector.goTalk(invite.ids, invite.kind)}>{asked ? 'Listen' : 'Go over'}</button>
        <button type="button" className="btn" onClick={() => cityDirector.decline()}>{asked ? 'Not now' : 'Keep walking'}</button>
      </div>
    </section>
  )
}

const hue = (m: number) => `hsl(${8 + m * 1.1}, 70%, 60%)`

/** The town: its empathy, how everyone is, what happened, and what people remember of the visitor. */
export function TownPanel() {
  const open = useStore((s) => s.townPanel)
  const moods = useStore((s) => s.moods)
  const events = useStore((s) => s.events)
  const memories = useStore((s) => s.memories)
  const m = meter(useStore((s) => s))
  if (!open) return null
  const remembered = INHABITANTS.filter((p) => memories[p.id]?.length)
  return (
    <section className="town" role="dialog" aria-label="The town" data-scroll>
      <header>
        <div>
          <p className="eyebrow">Alder Park · today</p>
          <h2>Town empathy <em style={{ color: hue(m.value) }}>{m.value}</em><small>/100</small></h2>
        </div>
        <button type="button" className="link" onClick={() => store.set({ townPanel: false })}>Close ✕</button>
      </header>
      <p className="town-how">Half of this number is everyone’s average wellbeing right now ({m.wellbeing}). The other half is the balance of what was done today: {m.kind} kind {m.kind === 1 ? 'act' : 'acts'}, {m.harm} harmful. Nothing in it is random.</p>
      <h3>What happened</h3>
      {events.length === 0 && <p className="town-empty">Nothing yet. Become someone and talk to people: what you say will be recorded here.</p>}
      <ol className="town-log">
        {[...events].reverse().map((e) => <li key={e.n} className={`ev-${e.kind}`}><i aria-hidden="true" />{e.text}</li>)}
      </ol>
      <h3>How everyone is</h3>
      <ul className="town-people">
        {INHABITANTS.map((p) => {
          const v = Math.round(moods[p.id] ?? p.mood)
          const d = v - p.mood
          return (
            <li key={p.id}>
              <button type="button" className="link" onClick={() => { if (store.get().cam === 'fly') { store.set({ selected: p.id, townPanel: false }); cityDirector.lookAt(p.id) } }}>{p.name}</button>
              <span className="bar"><i style={{ width: `${v}%`, background: hue(v) }} /></span>
              <span className="num">{v}{d !== 0 && <small className={d > 0 ? 'up' : 'down'}>{d > 0 ? '+' : ''}{d}</small>}</span>
            </li>
          )
        })}
      </ul>
      {remembered.length > 0 && (
        <>
          <h3>What people remember of you</h3>
          <ul className="town-mem">
            {remembered.map((p) => <li key={p.id}><b>{p.name}</b>{memories[p.id].map((x, i) => <span key={i}>{x}</span>)}</li>)}
          </ul>
        </>
      )}
    </section>
  )
}

/** A possible future version of someone: written by the AI from what happened today, and labelled as such. */
export function FutureCard() {
  const future = useStore((s) => s.future)
  if (!future) return null
  const p = byId(future.id)
  return (
    <section className="future" role="dialog" aria-label={`A possible future ${p.name}`}>
      <header>
        <div>
          <p className="eyebrow">A possible future · simulated, not a prediction</p>
          <h2>{p.name}, ten years on</h2>
        </div>
        <button type="button" className="link" onClick={() => { hush(); store.set({ future: null }) }}>Close ✕</button>
      </header>
      {future.busy && <p className="future-wait">Looking ten years ahead…</p>}
      {future.text && <p className="future-text">“{future.text}”</p>}
      {future.error && <p className="live-note warn">{future.error} <button type="button" className="link" onClick={() => void futureOf(future.id)}>Try again</button></p>}
      {future.text && <p className="future-note">This is one way it could go, imagined by the AI from what {p.name} remembers of today. Say different things and this future changes.</p>}
    </section>
  )
}

/** For the card of a selected person: who they are tied to. */
export function Ties({ id }: { id: string }) {
  const ties = tiesOf(id)
  if (!ties.length) return null
  return (
    <ul className="ties">
      {ties.map((t) => <li key={t.id}><i style={{ background: BOND_COLOR[t.kind] }} /><b>{byId(t.id).name}</b> {t.note}</li>)}
    </ul>
  )
}
