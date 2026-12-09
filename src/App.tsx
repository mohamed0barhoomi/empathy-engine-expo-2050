import { useEffect, useRef } from 'react'
import { checkAi, closeLive, endLive } from './ai/talk.ts'
import { AVATARS } from './city/inhabitants.ts'
import { cityDirector, director } from './state/director.ts'
import { CityCard, CityTop, LiveTalk } from './ui/City.tsx'
import { Companion, Dock, FutureCard, InviteCard, TownPanel, toggleCompanion, toggleLens, toggleNight, toggleTown } from './ui/Future.tsx'
import { loadPeople } from './world/person.ts'
import { loadTown } from './world/photo.ts'
import { advance, choose, closeScene, restart, startBeat, startTalk } from './state/runner.ts'
import { store, useStore } from './state/store.ts'
import { outcome, played } from './story/outcome.ts'
import { Dialogue } from './ui/Dialogue.tsx'
import { Help, Meters, Presenter, Rail, StopCard, TopBar } from './ui/Hud.tsx'
import { Panels } from './ui/Panels.tsx'
import { setSound, setTension } from './ui/sound.ts'
import { STOPS } from './world/route.ts'
import { World } from './world/World.ts'
import { travel } from './city/society.ts'

function Intro() {
  const ready = useStore((s) => s.ready)
  const failed = useStore((s) => s.failed)
  const real = useStore((s) => s.realPeople)
  const begin = (withSound: boolean) => {
    if (withSound) setSound(true)
    store.set({ started: true, sound: withSound })
    director.goStop(1)
  }
  return (
    <div className="intro" role="dialog" aria-modal="true" aria-label="Welcome to the Empathy Engine">
      <div className="intro-inner">
        <p className="eyebrow">Future Expo 2050 · Human Relationships</p>
        <h1>Empathy <em>Engine</em></h1>
        <p className="tagline-big">Before you judge someone online, live one day in their place.</p>
        <p className="intro-text">
          It is 2050. This town is a simulation a class enters together. Below you, one photo is about to be posted in a
          class chat. You will fly down, meet the people, and live the same moment twice: as the person it happens to, and
          as the person who sends it.
        </p>
        <ul className="howto">
          <li><b>Scroll</b><span>to fly through the town. Arrow keys and the rail work too.</span></li>
          <li><b>Click a person</b><span>with a name above their head to talk.</span></li>
          <li><b>Switch sides</b><span>at the top: Observer, Maya or Leo. The town stays the same.</span></li>
        </ul>
        <div className="intro-actions">
          <button type="button" className="btn primary big" disabled={!ready} autoFocus onClick={() => begin(false)}>
            {ready ? 'Enter the town' : 'Building the town…'}
          </button>
          <button type="button" className="btn big" disabled={!ready} onClick={() => begin(true)}>Enter with sound</button>
          {real && (
            <button type="button" className="btn big city" disabled={!ready} onClick={() => { store.set({ started: true }); cityDirector.enter(true) }}>
              Explore the living city
            </button>
          )}
        </div>
        {real && <p className="content-note">Living city: fly freely, become any inhabitant, and talk with AI-driven people as the target or as the bully.</p>}
        <p className="content-note">
          A fictional story about bullying, with no graphic content. You can pause or leave at any moment.
          {failed && ' 3D graphics could not start on this device, so the story will play as text over a still background.'}
        </p>
      </div>
    </div>
  )
}

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const started = useStore((s) => s.started)
  const paused = useStore((s) => s.paused)
  const failed = useStore((s) => s.failed)
  const scene = useStore((s) => s.scene)
  const panel = useStore((s) => s.panel)
  const bigText = useStore((s) => s.bigText)
  const reduced = useStore((s) => s.reduced)
  const story = useStore((s) => s.story)
  const stop = useStore((s) => s.stop)
  const mode = useStore((s) => s.mode)
  const live = useStore((s) => s.live)

  // load the realistic people, then start the 3D world once
  useEffect(() => {
    let world: World | null = null
    let gone = false
    void checkAi()
    void Promise.all([loadPeople(AVATARS), loadTown()]).then(([real]) => {
      if (gone) return
      try {
        world = new World(canvas.current!, labels.current!)
        store.set({ ready: true, realPeople: real })
      } catch (err) {
        console.warn('The 3D world could not start:', err)
        store.set({ ready: true, failed: true })
      }
      ;(window as unknown as Record<string, unknown>).__ee = { world, store, director, cityDirector, travel, startBeat, startTalk, advance, choose, closeScene, restart }
    })
    return () => {
      gone = true
      world?.dispose()
    }
  }, [])

  // the wheel flies the drone; the page itself never scrolls
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest?.('[data-scroll]')) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 600 : 1
      director.nudge(Math.max(-220, Math.min(220, e.deltaY * unit)) * 0.00021)
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const s = store.get()
      const el = e.target as HTMLElement
      const onControl = ['BUTTON', 'A', 'INPUT', 'SUMMARY'].includes(el.tagName)
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (!s.started) return
      if (s.mode === 'city') {
        if (key === 'Escape' && s.townPanel) store.set({ townPanel: false })
        else if (key === 'Escape' && s.future) store.set({ future: null })
        else if (key === 'Escape' && s.live && !s.live.ended) void endLive()
        else if (key === 'Escape' && s.live && !s.live.busy) closeLive()
        else if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') {
          if (key === 'l') toggleLens()
          else if (key === 'c') toggleCompanion()
          else if (key === 'n') toggleNight()
          else if (key === 't') toggleTown()
        }
        return
      }
      if (key === 'Escape') {
        if (s.help) store.set({ help: false })
        else if (s.scene) closeScene()
        else if (s.panel) store.set({ panel: null })
        else if (s.menu) store.set({ menu: false })
        return
      }
      if (s.scene) {
        if ((key === ' ' || key === 'Enter') && !onControl) {
          e.preventDefault()
          advance()
        } else if (/^[1-4]$/.test(key) && s.scene.phase === 'choose') {
          const i = Number(key) - 1
          if (s.scene.kind === 'beat') {
            const c = s.scene.choices?.[i]
            if (c) choose(c.id)
          } else if (s.scene.options?.[i]) choose(i)
        }
        return
      }
      if (s.panel || s.help) return
      if (key === 'p') return store.set({ presenter: !s.presenter })
      if (key === 'h' || key === '?') return store.set({ help: true })
      if (key === 'm') {
        setSound(!s.sound)
        return store.set({ sound: !s.sound })
      }
      if (key === ' ' && !onControl) {
        e.preventDefault()
        return store.set({ paused: !s.paused })
      }
      const fly = key === 'ArrowDown' || key === 's' ? 1 : key === 'ArrowUp' || key === 'w' ? -1 : 0
      if (fly) {
        e.preventDefault()
        return director.nudge(fly * 0.014)
      }
      const jump = key === 'PageDown' || key === 'ArrowRight' || key === 'n' ? 1 : key === 'PageUp' || key === 'ArrowLeft' || key === 'b' ? -1 : 0
      if (jump) {
        e.preventDefault()
        return director.goStop(s.stop + jump)
      }
      if (key === 'Home') director.goStop(0)
      if (key === 'End') director.goStop(STOPS.length - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // the world loses colour as things get worse for Maya, and the sound sours with it
  const any = played(story, 'maya') + played(story, 'leo') > 0
  const o = outcome(story)
  const inStory = stop >= 3 && stop <= 6
  const grade = any && inStory ? 0.55 + (o.well / 100) * 0.6 : 1
  useEffect(() => {
    setTension(any ? 1 - o.well / 100 : 0.2)
  }, [any, o.well])

  useEffect(() => {
    document.title = mode === 'city' ? 'Living city · Empathy Engine' : `${STOPS[stop].name} · Empathy Engine`
  }, [stop, mode])

  return (
    <div className={`app ${bigText ? 'big-text' : ''} ${reduced ? 'reduced' : ''} ${scene ? 'in-scene' : ''} ${failed ? 'no-3d' : ''}`}>
      <canvas ref={canvas} className="world" style={{ filter: `saturate(${(mode === 'city' ? 1 : grade).toFixed(2)})` }} aria-label="A real-time 3D view of the town of Alder Park" role="img" />
      <div className="vignette" aria-hidden="true" />
      <div ref={labels} className="tags" />
      {started && (
        <main className="hud">
          <h1 className="sr-only">Empathy Engine: {mode === 'city' ? 'the living city' : STOPS[stop].name}</h1>
          {mode === 'city' && <CityTop />}
          {mode === 'city' && !live && <CityCard />}
          {mode === 'city' && <LiveTalk />}
          {mode === 'city' && <Dock />}
          {mode === 'city' && <Companion />}
          {mode === 'city' && <InviteCard />}
          {mode === 'city' && <FutureCard />}
          {mode === 'city' && <TownPanel />}
          {mode === 'tour' && !scene && <TopBar />}
          {mode === 'tour' && !scene && <Rail />}
          {mode === 'tour' && !scene && !panel && <Meters />}
          {mode === 'tour' && !scene && !panel && <StopCard />}
          <Dialogue />
          <Panels />
          <Presenter />
          <Help />
          {paused && !scene && (
            <div className="paused">
              <p>Paused</p>
              <button type="button" className="btn primary" autoFocus onClick={() => store.set({ paused: false })}>Resume</button>
            </div>
          )}
        </main>
      )}
      {!started && <Intro />}
    </div>
  )
}
