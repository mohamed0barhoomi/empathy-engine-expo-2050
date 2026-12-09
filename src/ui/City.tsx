/**
 * The interface of the living city: the role switch, who you are, how to move,
 * the card for a selected inhabitant, and the live conversation panel.
 */
import { useEffect, useRef, useState } from 'react'
import { closeLive, endLive, futureOf, retryLive, rewindLive, sayLive, startLive, switchReality } from '../ai/talk.ts'
import { byId } from '../city/inhabitants.ts'
import { cityDirector } from '../state/director.ts'
import { store, useStore } from '../state/store.ts'
import { AURA } from '../world/lens.ts'
import { Ties } from './Future.tsx'
import { setSound } from './sound.ts'
import { hush } from './voice.ts'

/** The browser's speech recognition, where it exists (Edge and Chrome). */
interface Recognizer {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
const recognizer = (): (new () => Recognizer) | null => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}
const MIC_ERRORS: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow it for this page (the icon in the address bar), then try again.',
  'service-not-allowed': 'The browser does not allow speech recognition here.',
  'no-speech': 'I did not hear anything. Try again, a little closer to the microphone.',
  'audio-capture': 'No microphone was found on this computer.',
  network: 'Speech recognition needs the internet and could not reach its service.',
}

const FEEL: Record<string, string> = {
  neutral: 'calm', happy: 'happy', laugh: 'laughing', sad: 'sad', hurt: 'hurt', angry: 'angry', afraid: 'afraid',
  anxious: 'anxious', uncomfortable: 'uncomfortable', embarrassed: 'embarrassed', confident: 'confident', smug: 'smug',
  relieved: 'relieved', surprised: 'surprised', guilty: 'guilty', caring: 'caring', thinking: 'thinking',
}
const moodWord = (m: number) => (m < 30 ? 'very low' : m < 45 ? 'low' : m < 60 ? 'unsettled' : m < 75 ? 'okay' : 'good')

export function CityTop() {
  const role = useStore((s) => s.role)
  const me = useStore((s) => s.me)
  const sound = useStore((s) => s.sound)
  const aiOk = useStore((s) => s.aiOk)
  const live = useStore((s) => s.live)
  return (
    <header className="top">
      <div className="brand">
        <span className="brand-dot" aria-hidden="true" />
        <div>
          <strong>Alder Park · living city</strong>
          <span className="where" aria-live="polite">{me ? `You are ${byId(me).name}, ${byId(me).role.toLowerCase()}` : 'Flying freely. Click a person to become them.'}</span>
        </div>
      </div>
      <div className="persp" role="group" aria-label="Which side of bullying you explore">
        <button type="button" className="persp-btn p-maya" aria-pressed={role === 'victim'} disabled={!!live} onClick={() => store.set({ role: 'victim' })}>
          <span className="persp-dot" aria-hidden="true" />
          <span>Be the target<small>someone picks on you</small></span>
        </button>
        <button type="button" className="persp-btn p-leo" aria-pressed={role === 'bully'} disabled={!!live} onClick={() => store.set({ role: 'bully' })}>
          <span className="persp-dot" aria-hidden="true" />
          <span>Be the bully<small>see what it does</small></span>
        </button>
      </div>
      <div className="tools">
        <span className={`ai-dot ${aiOk ? 'ok' : aiOk === false ? 'bad' : ''}`} title={aiOk ? 'AI characters connected' : 'AI characters not connected'}>AI</span>
        <button type="button" className="tool wide" aria-pressed={sound} onClick={() => { setSound(!sound); store.set({ sound: !sound }) }}>{sound ? 'Sound + voices on' : 'Sound + voices off'}</button>
        <button type="button" className="tool wide" disabled={!!live} onClick={() => cityDirector.enter(false)}>Guided story</button>
      </div>
    </header>
  )
}

export function CityCard() {
  const cam = useStore((s) => s.cam)
  const me = useStore((s) => s.me)
  const selected = useStore((s) => s.selected)
  const near = useStore((s) => s.near)
  const role = useStore((s) => s.role)
  const moods = useStore((s) => s.moods)
  const notice = useStore((s) => s.notice)
  const aiOk = useStore((s) => s.aiOk)
  const real = useStore((s) => s.realPeople)
  const lens = useStore((s) => s.lens)
  const thoughts = useStore((s) => s.thoughts)
  const wondering = useStore((s) => s.wondering)
  const memories = useStore((s) => s.memories)
  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => store.set({ notice: null }), 3500)
    return () => window.clearTimeout(t)
  }, [notice])

  if (!real) {
    return <section className="card city-card"><h2>The living city needs the 3D people</h2><p className="card-text">The realistic character files could not be loaded on this device, so only the guided story is available.</p><div className="card-actions"><button type="button" className="btn primary" onClick={() => cityDirector.enter(false)}>Back to the guided story</button></div></section>
  }
  const sel = selected ? byId(selected) : null
  const nr = near ? byId(near) : null
  return (
    <>
      {cam === 'fly' && (
        <section className="card city-card" aria-live="polite">
          {sel ? (
            <>
              <p className="eyebrow">{sel.role} · {sel.age}</p>
              <h2>{sel.name}</h2>
              <p className="card-text">{sel.personality}</p>
              <p className="card-hint">Feeling {moodWord(moods[sel.id] ?? sel.mood)} today.{memories[sel.id]?.length ? ` Remembers you (${memories[sel.id].length}).` : ''}</p>
              {lens && (
                <div className="lens-read">
                  <span className="bar"><i style={{ width: `${moods[sel.id] ?? sel.mood}%` }} /></span>
                  <span className="num">wellbeing {Math.round(moods[sel.id] ?? sel.mood)}</span>
                  <p className="lens-thought">{thoughts[sel.id] ? `“${thoughts[sel.id].text}”` : wondering === sel.id ? 'Reading their thoughts…' : ''}</p>
                  <Ties id={sel.id} />
                </div>
              )}
              <div className="card-actions">
                <button type="button" className="btn primary" onClick={() => cityDirector.become(sel.id)}>Become {sel.name}</button>
                <button type="button" className="btn" onClick={() => cityDirector.lookAt(sel.id)}>Fly closer</button>
                <button type="button" className="btn" onClick={() => { cityDirector.lookAt(sel.id); void futureOf(sel.id) }}>A possible future</button>
              </div>
            </>
          ) : (
            <>
              <p className="eyebrow">Free camera</p>
              <h2>Explore, then choose who to be</h2>
              <p className="card-text">Fly anywhere. Click any person to see who they are, then become them and walk the town in their body.</p>
            </>
          )}
          <ul className="keys">
            <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> fly</li>
            <li><kbd>Q</kbd><kbd>E</kbd> down / up</li>
            <li>drag to look</li>
            <li>wheel to zoom</li>
            <li><kbd>Shift</kbd> faster</li>
          </ul>
        </section>
      )}
      {cam === 'walk' && me && (
        <section className="city-walk" aria-live="polite">
          <p>
            {role === 'victim'
              ? 'You are the target today. Walk around; sooner or later someone will come up to you. You can also click anyone to go and talk to them.'
              : 'You are exploring the bully side. Click a person to walk up and talk to them.'}
          </p>
          <ul className="keys">
            <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk</li>
            <li><kbd>Shift</kbd> run</li>
            <li>drag to look around</li>
            <li>click a person, or <kbd>E</kbd> when close, to talk</li>
            <li><kbd>F</kbd> leave this body</li>
          </ul>
        </section>
      )}
      {cam === 'walk' && nr && (
        <button type="button" className="talk-prompt" onClick={() => startLive(nr.id, 'approach')}>
          <kbd>E</kbd> Talk to {nr.name}
        </button>
      )}
      {notice && <p className="city-notice" role="status">{notice}</p>}
      {aiOk === false && <p className="city-notice warn" role="alert">The AI service is not connected, so people cannot answer. Check the .env key and restart.</p>}
    </>
  )
}

export function LiveTalk() {
  const live = useStore((s) => s.live)
  const role = useStore((s) => s.role)
  const me = useStore((s) => s.me)
  const lens = useStore((s) => s.lens)
  const moods = useStore((s) => s.moods)
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [micNote, setMicNote] = useState<string | null>(null)
  const rec = useRef<Recognizer | null>(null)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const n = live?.msgs.length ?? 0
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' })
  }, [n, live?.busy, live?.aftermath])
  useEffect(() => {
    if (!live) setText('')
  }, [live])
  // the microphone never stays open while someone else is talking or after the talk is over
  // when the AI service makes the visitor wait, say why
  const [slow, setSlow] = useState(false)
  const waiting = !!live?.busy
  useEffect(() => {
    setSlow(false)
    if (!waiting) return
    const t = window.setTimeout(() => setSlow(true), 9000)
    return () => window.clearTimeout(t)
  }, [waiting, n])
  const micOff = !live || live.busy || live.ended
  useEffect(() => {
    if (micOff) rec.current?.abort()
  }, [micOff])
  useEffect(() => () => rec.current?.abort(), [])
  if (!live || !me) return null
  const first = byId(live.ids[0])
  const lastEmotion = [...live.msgs].reverse().find((m) => m.who === live.ids[0])?.emotion ?? 'neutral'
  const send = () => {
    if (!text.trim()) return
    rec.current?.abort()
    sayLive(text)
    setText('')
  }
  /**
   * Speak instead of typing. What was heard is written into the box and nothing
   * is sent: the visitor reads it, corrects it if it was misheard, and sends it.
   */
  const Rec = recognizer()
  const mic = () => {
    if (listening) {
      rec.current?.stop()
      return
    }
    if (!Rec) return
    hush()
    const r = new Rec()
    const before = text.trim()
    r.lang = 'en-US'
    r.interimResults = true
    r.continuous = false
    r.onresult = (e) => {
      let heard = ''
      for (let i = 0; i < e.results.length; i++) heard += e.results[i][0].transcript
      heard = heard.trim()
      if (!heard) return
      if (!before) heard = heard[0].toUpperCase() + heard.slice(1)
      setText(`${before ? `${before} ` : ''}${heard}`.slice(0, 400))
    }
    r.onerror = (e) => {
      if (e.error !== 'aborted') setMicNote(MIC_ERRORS[e.error] ?? `The microphone stopped (${e.error}).`)
    }
    r.onend = () => {
      setListening(false)
      rec.current = null
      input.current?.focus()
    }
    rec.current = r
    setMicNote(null)
    setListening(true)
    try {
      r.start()
    } catch {
      setListening(false)
      setMicNote('The microphone could not start.')
    }
  }
  return (
    <section className={`live ${live.kind}`} aria-label={`Conversation with ${first.name}`}>
      <header className="live-head">
        <div>
          <strong>{live.ids.map((id) => byId(id).name).join(' & ')}</strong>
          <span className={`feel f-${lastEmotion}`}>{FEEL[lastEmotion] ?? lastEmotion}</span>
        </div>
        <span className="live-kind">{live.kind === 'bullied' ? `${first.name} came up to you` : live.kind === 'asked' ? `${first.name} asked for you` : live.kind === 'witness' ? 'You are a witness' : role === 'bully' ? 'You approached · bully side' : 'You approached'}</span>
        {!live.ended && <button type="button" className="link" onClick={() => void endLive()}>End conversation ✕</button>}
      </header>
      {(lens || live.realities.length > 0 || Object.keys(live.reach).length > 0) && (
        <div className="live-lens">
          {live.ids.map((id) => {
            const v = Math.round(moods[id] ?? byId(id).mood)
            const emo = [...live.msgs].reverse().find((m) => m.who === id)?.emotion ?? 'neutral'
            return (
              <span key={id} className="well" title={`${byId(id).name}'s wellbeing right now`}>
                <b>{byId(id).name}</b>
                <span className="bar"><i style={{ width: `${v}%`, background: (AURA[emo] ?? AURA.neutral).c }} /></span>
                <span className="num">{v}</span>
              </span>
            )
          })}
          {Object.entries(live.reach).filter(([, d]) => d).map(([id, d]) => (
            <span key={id} className={`reach ${d < 0 ? 'hurt' : 'warm'}`} title={`${byId(id).name} is not in this conversation, but is close to someone who is, and nearby`}>
              → {byId(id).name} {d > 0 ? '+' : '−'}{Math.abs(d)}
            </span>
          ))}
          <span className="reality-now">{live.reality}{live.realities.length > 0 ? ' · the one you are living' : ''}</span>
        </div>
      )}
      <div className="live-log" ref={log} data-scroll role="log" aria-live="polite">
        {live.msgs.map((m, i) => {
          const turn = live.msgs.slice(0, i).filter((x) => x.who === 'me').length
          return (
            <p key={i} className={m.who === 'me' ? 'mine' : 'theirs'}>
              <b>{m.who === 'me' ? 'You' : m.name}</b>
              {m.text}
              {m.who !== 'me' && lens && m.thought && <span className="msg-thought"><i aria-hidden="true">thinks</i> {m.thought}</span>}
              {m.who === 'me' && (!live.busy || !!live.error) && (
                <button type="button" className="rewind" title="Go back to just before you said this, and say something else" onClick={() => rewindLive(turn)}>↺ rewind to here</button>
              )}
            </p>
          )
        })}
        {live.busy && !live.ended && <p className="theirs typing" aria-label="Thinking"><i /><i /><i /></p>}
        {live.busy && slow && <p className="live-note">Still waiting for the AI service. The free key allows only a few replies per minute, so it sometimes has to wait its turn.</p>}
        {live.wantsOut && !live.ended && !live.busy && <p className="live-note">{live.wantsOut} wants to go. It is your conversation: say something more, or end it.</p>}
        {live.overLine && <p className="live-note">That went past what this simulation will play out. Real cruelty of that kind does real damage.</p>}
        {live.error && (
          <p className="live-note warn">{live.error} <button type="button" className="link" onClick={retryLive}>Try again</button></p>
        )}
        {live.ended && live.busy && <p className="live-note">Asking how it left them…</p>}
        {live.aftermath && live.aftermath.map((a) => (
          <div key={a.id} className="aftermath">
            <b>What {a.name} is thinking now</b>
            <p>“{a.thought}”</p>
            <span>Wellbeing: {moodWord(a.mood)} ({a.mood}/100)</span>
            <button type="button" className="link future-link" onClick={() => void futureOf(a.id)}>See a possible future {a.name} →</button>
          </div>
        ))}
        {live.aftermath && live.ripples.length > 0 && (
          <div className="aftermath ripple">
            <b>It does not stop with them</b>
            {live.ripples.map((r) => <span key={r.id}>{r.name} ({r.delta > 0 ? '+' : ''}{r.delta}): {byId(r.from).name} is {r.note}.</span>)}
          </div>
        )}
        {live.realities.length > 0 && (!live.busy || !!live.error) && (
          <div className="realities">
            <b>Parallel realities</b>
            <small>Other ways this same moment went, simulated by the AI and set aside. The town only remembers the reality you end in.</small>
            {live.realities.map((r) => {
              const said = r.msgs.slice(r.forkAt).find((m) => m.who === 'me')
              return (
                <div key={r.id} className="reality">
                  <span className="reality-tag">{r.label}{r.id === 0 ? ' · original' : ''} · simulated</span>
                  {said && <p>You said: “{said.text}”</p>}
                  <p className="reality-out">{Object.entries(r.moods).map(([id, v]) => `${byId(id).name} ${Math.round(v)}`).join(' · ')} <em>(now: {Object.keys(r.moods).map((id) => Math.round(moods[id] ?? 0)).join(' · ')})</em></p>
                  <button type="button" className="link" onClick={() => switchReality(r.id)}>Step into {r.label} →</button>
                </div>
              )
            })}
          </div>
        )}
      </div>
      {!live.ended && (
        <>
          {live.suggestions.length > 0 && (
            <ul className="live-suggest">
              {live.suggestions.map((s, i) => (
                <li key={i}>
                  <button type="button" className={`sug t-${s.tone.replace(/\s+/g, '-')}`} onClick={() => sayLive(s.text, s.tone)}>
                    <small>{s.tone}</small>
                    {s.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {(listening || micNote) && <p className={`mic-note ${listening ? 'on' : ''}`} role="status">{listening ? 'Listening… speak, then check the words before you send them.' : micNote}</p>}
          <form className="live-input" onSubmit={(e) => { e.preventDefault(); send() }}>
            {Rec && (
              <button type="button" className={`mic ${listening ? 'on' : ''}`} disabled={live.busy} aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Speak your line into the microphone'} title={listening ? 'Stop listening' : 'Speak instead of typing'} onClick={mic}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a1 1 0 0 0-2 0 4 4 0 0 1-8 0 1 1 0 0 0-2 0 6 6 0 0 0 5 5.91V20H8.5a1 1 0 0 0 0 2h7a1 1 0 0 0 0-2H13v-2.59a6 6 0 0 0 5-5.91Z" /></svg>
              </button>
            )}
            <input ref={input} value={text} maxLength={400} disabled={live.busy} autoFocus onChange={(e) => setText(e.target.value)} placeholder={live.busy ? '…' : `Your turn. Write exactly what ${byId(me).name} says`} aria-label="Your message" />
            <button type="submit" className="btn primary" disabled={live.busy || !text.trim()}>Send</button>
          </form>
        </>
      )}
      {live.ended && !live.busy && (
        <div className="live-end">
          {role === 'bully' && live.aftermath?.some((a) => a.mood < 50) && <p>You saw it from the outside. Switch to “Be the target” to feel the same moment from inside.</p>}
          <button type="button" className="btn primary" autoFocus onClick={closeLive}>Back to the town</button>
          {live.msgs.some((m) => m.who === 'me') && <button type="button" className="btn" title="Return to just before your last line. What happened after it is kept as a parallel reality." onClick={() => rewindLive(live.msgs.filter((m) => m.who === 'me').length - 1)}>↺ Rewind and try other words</button>}
        </div>
      )}
    </section>
  )
}
