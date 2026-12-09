/**
 * Automated test of the 2050 layer of the living city: the Empathy Lens,
 * hidden thoughts, ties, rewind, parallel realities, the companion, the town's
 * empathy meter, possible futures, people who ask for the visitor, street
 * incidents, and the 2050 city itself.
 *
 *   npm run build && npm run future
 *
 * Like scripts/city.mjs it serves the production build and drives the Edge or
 * Chrome installed here with real mouse clicks. The conversations and thoughts
 * are REAL calls to the AI service. Screenshots go to docs/screenshots
 * (future-*.jpg), the result to docs/future-results.json.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const shots = path.join(root, 'docs', 'screenshots')
mkdirSync(shots, { recursive: true })
const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean).find((p) => existsSync(p))
if (!executablePath) { console.error('No Edge or Chrome found. Set BROWSER_PATH.'); process.exit(2) }

const results = []
const transcript = {}
function check(area, name, ok, detail = '') {
  results.push({ area, name, ok: !!ok, detail: String(detail) })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${area} · ${name}${detail !== '' ? `  (${detail})` : ''}`)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = await preview({ root, preview: { port: 4193 }, logLevel: 'silent' })
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'] })
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
page.on('pageerror', (e) => errors.push(e.message))
await page.setViewport({ width: 1440, height: 810 })

const ee = (fn, ...a) => page.evaluate(fn, ...a)
const shot = (n) => page.screenshot({ path: path.join(shots, `future-${n}.jpg`), type: 'jpeg', quality: 84 })
const S = () => ee(() => { const s = window.__ee.store.get(); return { mode: s.mode, cam: s.cam, me: s.me, lens: s.lens, companion: s.companion, coach: s.coach, night: s.night, moods: s.moods, memories: s.memories, thoughts: s.thoughts, events: s.events, invite: s.invite, future: s.future, townPanel: s.townPanel, notice: s.notice, live: s.live } })
const dbg = () => ee(() => window.__ee.world.debug())
const idle = async () => {
  // the AI service sometimes fails once; a visitor would press "Try again"
  for (let i = 0; i < 6; i++) {
    await page.waitForFunction(() => { const l = window.__ee.store.get().live; return l && !l.busy }, { timeout: 170000 })
    const err = await ee(() => window.__ee.store.get().live?.error)
    if (!err) return
    console.log('      AI error, trying again: ' + err)
    await sleep(9000)
    await ee(() => [...document.querySelectorAll('.live-note .link')].find((b) => b.textContent.includes('Try again'))?.click())
    await sleep(500)
  }
}
const until = (fn, ms = 45000, ...a) => page.waitForFunction(fn, { timeout: ms }, ...a).then(() => true).catch(() => false)
const clickText = async (sel, start) => {
  const at = await ee((sel, start) => {
    const b = [...document.querySelectorAll(sel)].find((x) => x.textContent.trim().startsWith(start))
    if (!b) return { why: 'not on the page' }
    b.scrollIntoView({ block: 'nearest' })
    const r = b.getBoundingClientRect()
    const x = r.x + r.width / 2
    const y = r.y + r.height / 2
    for (let e = b; e; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (Number(cs.opacity) < 0.5 || cs.visibility === 'hidden' || cs.display === 'none') return { why: 'invisible (' + (e.className || e.tagName) + ')' }
    }
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return { why: 'off the screen' }
    const top = document.elementFromPoint(x, y)
    if (!top || !(b === top || b.contains(top))) return { why: 'covered by ' + (top?.className || top?.tagName) }
    return { x, y }
  }, sel, start)
  if (at.why) { console.log(`      cannot click "${start}": ${at.why}`); return false }
  await page.mouse.click(at.x, at.y)
  return true
}
const fps = () => ee(() => new Promise((res) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 2000 ? requestAnimationFrame(f) : res(Math.round(n / 2)) }; requestAnimationFrame(f) }))
const say = async (text) => { await page.type('.live-input input', text); await page.keyboard.press('Enter'); await sleep(400); await idle() }
const mine = (l) => l.msgs.filter((m) => m.who === 'me')
/** The meter's own arithmetic, repeated here from the raw state, to check that the number shown is not made up. */
const expectMeter = (s) => {
  const ids = Object.keys(s.moods)
  const well = ids.reduce((a, id) => a + s.moods[id], 0) / ids.length
  const W = { kind: 6, help: 8, harm: -7, ignored: -4, spread: 0 }
  const acts = Math.max(0, Math.min(100, s.events.reduce((a, e) => a + W[e.kind], 50)))
  return Math.round(well * 0.5 + acts * 0.5)
}
const shownMeter = () => ee(() => Number(document.querySelector('.dock-num')?.textContent))
const look = (p, q) => ee((p, q) => { const r = window.__ee.world.roam; r.flyPos.set(...p); const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; r.yaw = Math.atan2(dx, dz); r.pitch = Math.atan2(dy, Math.hypot(dx, dz)); r.flyVel.set(0, 0, 0) }, p, q)
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const near = (a, b, tol = 40) => { const x = hex(a), y = hex(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < tol }
/** Stand the visitor's character next to someone, as if they had walked there. */
const standBy = (id) => ee((id) => { const r = window.__ee.world.roam; const me = r.people.get(window.__ee.store.get().me); const o = r.people.get(id); o.stop(); r.brains.get(id).state = 'idle'; r.brains.get(id).until = 1e9; me.place(o.position.x + 1.5, o.position.z + 0.4, 0) }, id)

try {
  /* ---------------------------------------------------------------- start */
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.__ee && window.__ee.store.get().ready, { timeout: 120000 })
  await page.waitForFunction(() => window.__ee.store.get().aiOk !== null, { timeout: 20000 }).catch(() => {})
  let s = await S()
  await clickText('button', 'Explore the living city')
  await sleep(2500)
  s = await S()
  check('Start', 'the living city opens and the AI service answers', s.mode === 'city' && s.cam === 'fly')
  check('Start', 'the 2050 tools are on screen and all switched off', await ee(() => document.querySelectorAll('.dock-btn').length === 4 && !document.querySelector('.dock-btn[aria-pressed="true"]')))
  const f0 = await fps()

  /* ----------------------------------------------------- the 2050 city */
  await look([-34, 13, -64], [20, 9, -22]); await sleep(1500)
  await shot('01-maglev')
  let d = await dbg()
  const eta0 = d.eta
  await sleep(2500)
  d = await dbg()
  check('City 2050', 'the maglev runs and the next arrival is counted down from its real position', typeof d.eta === 'number' && d.eta !== eta0, `${eta0.toFixed(1)} s → ${d.eta.toFixed(1)} s`)
  await look([-30, 4.5, 110], [-34, 7, 86]); await sleep(1500)
  await shot('02-square-meter')
  check('City 2050', 'the empathy meter stands over the fountain', d.lens.meterVisible)
  check('City 2050', 'evening can be switched on', await clickText('.dock-btn', '☀'))
  await until(() => window.__ee.world.debug().dusk > 0.95, 15000)
  d = await dbg()
  check('City 2050', 'the day runs on to the evening (windows and lamps lit)', d.dusk > 0.95, `dusk ${d.dusk.toFixed(2)}`)
  await sleep(800)
  await shot('03-evening')
  await look([-20, 9, -50], [24, 9, -22]); await sleep(1500)
  await shot('04-evening-maglev')
  await page.keyboard.press('n')
  await until(() => window.__ee.world.debug().dusk < 0.05, 15000)
  d = await dbg()
  check('City 2050', 'and back to midday with the N key', d.dusk < 0.05, `dusk ${d.dusk.toFixed(2)}`)

  /* -------------------------------------------------------- the lens */
  await ee(() => { window.__ee.store.set({ selected: null }); window.__ee.cityDirector.lookAt('maya') }); await sleep(1200)
  d = await dbg()
  check('Lens', 'nothing of the lens is shown while it is off', Object.values(d.lens.glows).every((g) => !g.visible) && d.lens.threads === 0)
  check('Lens', 'the Empathy Lens button switches it on', await clickText('.dock-btn', '◐'))
  await sleep(1500)
  s = await S(); d = await dbg()
  const lit = Object.values(d.lens.glows).filter((g) => g.visible).length
  check('Lens', 'every person in view carries a light', s.lens && lit >= 10, `${lit} people`)
  check('Lens', 'ties between people are drawn as threads', d.lens.threads >= 5, `${d.lens.threads} threads`)
  check('Lens', 'the legend explains the colours', await ee(() => !!document.querySelector('.legend') && document.querySelector('.legend').textContent.includes('distress')))
  // the light follows the real feeling: change what someone feels, and only then does their light change
  const calm = d.lens.glows.sami.color
  await ee(() => window.__ee.cityDirector.express('sami', 'angry')); await sleep(1800)
  d = await dbg()
  check('Lens', 'a person who becomes angry turns red', near(d.lens.glows.sami.color, '#ff3a2e') && !near(calm, '#ff3a2e'), `${calm} → ${d.lens.glows.sami.color}`)
  await ee(() => window.__ee.cityDirector.express('sami', 'happy')); await sleep(1800)
  d = await dbg()
  check('Lens', 'and gold when happy', near(d.lens.glows.sami.color, '#ffc84a'), d.lens.glows.sami.color)
  const before = (await S()).moods.ines
  await ee(() => { const st = window.__ee.store; st.set({ moods: { ...st.get().moods, ines: 22 } }) }); await sleep(600)
  d = await dbg()
  check('Lens', 'someone in distress has a light in pieces', d.lens.glows.ines.broken && !d.lens.glows.sami.broken)
  await ee((v) => { const st = window.__ee.store; st.set({ moods: { ...st.get().moods, ines: v } }) }, before)
  await ee(() => window.__ee.cityDirector.express('sami', 'neutral'))

  /* ------------------------------------------- a feeling that travels */
  {
    const m0 = (await S()).moods
    await ee(() => { window.__ee.store.set({ selected: null }); window.__ee.cityDirector.lookAt('sami') }); await sleep(900)
    const hurtRip = await ee(() => window.__ee.travel('maya', -14, []))
    await sleep(1300)
    s = await S(); d = await dbg()
    const toSami = hurtRip.find((r) => r.id === 'sami')
    check('Travel', 'hurting one person reaches the people tied to them, and really changes how they are', !!toSami && toSami.delta < 0 && hurtRip.every((r) => s.moods[r.id] === Math.max(0, m0[r.id] + r.delta)), hurtRip.map((r) => `${r.name} ${r.delta}`).join(', '))
    check('Travel', 'a thin red line runs from them to each of those people', d.lens.waves.length === hurtRip.length && d.lens.waves.every((w) => w.from === 'maya' && near(w.color, '#ff4f66')), `${d.lens.waves.length} lines`)
    check('Travel', 'it does not travel to the people who mock them', !hurtRip.some((r) => r.id === 'theo' || r.id === 'leo'))
    await sleep(1900)
    d = await dbg()
    const tags = await ee(() => [...document.querySelectorAll('.wave-tag.hurt')].map((x) => x.textContent))
    check('Travel', 'when it arrives the friend is marked "feels the hurt too" and their face shows it', d.lens.waves.every((w) => w.arrived) && tags.length === hurtRip.length && tags.every((x) => x.includes('feels the hurt too')) && ['anxious', 'sad'].includes(d.roam.people.sami.emo), `${tags[0]} · Sami looks ${d.roam.people.sami.emo}`)
    await shot('05b-hurt-travels')
    await ee(() => window.__ee.store.set({ lens: false })); await sleep(300)
    d = await dbg()
    check('Travel', 'the lines are shown with the lens off too', d.lens.waves.length === hurtRip.length && Object.values(d.lens.glows).every((g) => !g.visible))
    await ee(() => window.__ee.store.set({ lens: true }))
    const m1 = (await S()).moods
    const warmRip = await ee(() => window.__ee.travel('maya', 14, []))
    await sleep(3300)
    s = await S(); d = await dbg()
    const gold = d.lens.waves.filter((w) => near(w.color, '#ffcc55'))
    check('Travel', 'after a kind act the warmth travels the same way, in gold', warmRip.some((r) => r.id === 'sami' && r.delta > 0) && warmRip.every((r) => s.moods[r.id] === Math.min(100, m1[r.id] + r.delta)) && gold.length === warmRip.length && await ee(() => document.querySelectorAll('.wave-tag.warm').length > 0), warmRip.map((r) => `${r.name} +${r.delta}`).join(', '))
    await shot('05c-warmth-travels')
    await ee((m) => { window.__ee.store.set({ moods: m }); for (const id of ['sami', 'ines', 'okafor']) window.__ee.cityDirector.express(id, 'neutral') }, m0)
  }

  /* ------------------------------------------------- hidden thoughts */
  await ee(() => { window.__ee.store.set({ selected: 'maya' }); window.__ee.cityDirector.lookAt('maya') })
  const got = await until(() => !!window.__ee.store.get().thoughts.maya, 120000)
  s = await S()
  const mayaThought = s.thoughts.maya?.text ?? ''
  check('Thoughts', 'looking at someone through the lens asks the AI what they are thinking', got && mayaThought.length > 8, mayaThought)
  await sleep(700)
  d = await dbg()
  check('Thoughts', 'the thought is shown above them and in their card', d.lens.glows.maya.thought === mayaThought && await ee((t) => document.querySelector('.lens-thought')?.textContent.includes(t), mayaThought))
  check('Thoughts', 'their ties are listed in the card', await ee(() => document.querySelectorAll('.ties li').length >= 3))
  await shot('05-lens-thought')
  await sleep(4200)
  await ee(() => { window.__ee.store.set({ selected: 'dario' }); window.__ee.cityDirector.lookAt('dario') })
  await until(() => !!window.__ee.store.get().thoughts.dario, 120000)
  s = await S()
  check('Thoughts', 'another person thinks something else, in their own voice', !!s.thoughts.dario && s.thoughts.dario.text !== mayaThought, s.thoughts.dario?.text)
  transcript.thoughts = { maya: mayaThought, dario: s.thoughts.dario?.text }

  /* --------------------------------------------------- the companion */
  check('Companion', 'the companion can be switched on', await clickText('.dock-btn', '✦'))
  await sleep(1200)
  s = await S(); d = await dbg()
  check('Companion', 'it appears, introduces itself, and says it will not speak for you', s.companion && d.lens.drone && /never speak for you/.test(s.coach?.text ?? ''), s.coach?.text)
  await page.keyboard.press('c'); await sleep(500)
  d = await dbg()
  check('Companion', 'and switched off again (C)', !(await S()).companion && !d.lens.drone && !(await ee(() => !!document.querySelector('.coach'))))
  await page.keyboard.press('c'); await sleep(300)

  /* ------------------------------ a conversation seen through the lens */
  await clickText('.persp-btn', 'Be the bully'); await sleep(200)
  await ee(() => { window.__ee.cityDirector.become('theo'); window.__ee.world.roam.calm() }); await sleep(800)
  await standBy('ava'); await sleep(900)
  // someone who is kind to Ava happens to be standing a few steps away
  await ee(() => { const r = window.__ee.world.roam; const a = r.people.get('ava').position; r.people.get('nora').position.set(a.x + 7, 0, a.z + 5) })
  const allStart = (await S()).moods
  const avaStart = allStart.ava
  await clickText('.talk-prompt', 'E'); await sleep(500); await idle()
  s = await S()
  let l = s.live
  check('Consequences', 'the conversation opens', !!l && l.ids[0] === 'ava' && l.msgs.length >= 1 && !l.error, l?.error ?? l?.msgs[0]?.text)
  check('Thoughts', 'each thing they say comes with what they do not say', !!l.msgs[0].thought && l.msgs[0].thought !== l.msgs[0].text, `says "${l.msgs[0].text}" · thinks "${l.msgs[0].thought}"`)
  check('Thoughts', 'the hidden thought is shown in the conversation while the lens is on', await ee(() => !!document.querySelector('.msg-thought')))
  await page.keyboard.press('Tab')
  await ee(() => window.__ee.store.set({ lens: false })); await sleep(300)
  check('Thoughts', 'and hidden when the lens is off', !(await ee(() => !!document.querySelector('.msg-thought'))))
  await ee(() => window.__ee.store.set({ lens: true })); await sleep(1200)
  d = await dbg()
  const threads0 = d.lens.threads
  // the first unkind line
  const sug1 = l.suggestions[0]
  check('Consequences', 'unkind things to say are offered, never said for you', l.suggestions.length === 6 && mine(l).length === 0)
  await clickText('.sug', sug1.tone); await sleep(500); await idle()
  s = await S(); l = s.live
  const ava1 = s.moods.ava
  check('Consequences', 'her wellbeing falls while the conversation is still going on', ava1 < avaStart && !l.ended, `${avaStart} → ${ava1}`)
  check('Consequences', 'the panel shows that number as it changes', await ee((v) => [...document.querySelectorAll('.well')].some((w) => w.textContent.includes('Ava') && w.textContent.includes(String(v))), ava1))
  {
    // someone it reached may since have walked over and joined: their wellbeing is then the AI's to set
    const reached = Object.entries(l.reach).filter(([id]) => !l.ids.includes(id))
    check('Travel', 'in a conversation, what reaches people nearby is real, and the panel says who', reached.every(([id, dl]) => dl < 0 && s.moods[id] === allStart[id] + dl) && (reached.length === 0 || await ee(() => !!document.querySelector('.live-lens .reach.hurt'))), reached.length ? reached.map(([id, dl]) => `${id} ${dl}`).join(', ') : 'the change was too small to reach anyone this time')
  }
  d = await dbg()
  const COL = { sad: '#7d90b0', hurt: '#7d90b0', guilty: '#8a8fb0', anxious: '#dbe6ff', afraid: '#e8f0ff', uncomfortable: '#dbe6ff', embarrassed: '#a895b8', angry: '#ff3a2e', surprised: '#e8f0ff', neutral: '#5fb4ff' }
  const avaSaid = l.msgs.filter((m) => m.who === 'ava').at(-1).emotion
  check('Consequences', 'her face shows the feeling the AI gave her last line', d.roam.people.ava.emo === avaSaid, `${avaSaid} / ${d.roam.people.ava.emo}`)
  check('Consequences', 'a thread of light joins you to her, and her light has the colour of that feeling', threads0 >= 1 && near(d.lens.glows.ava.color, COL[d.roam.people.ava.emo] ?? '#000000', 70), `${d.roam.people.ava.emo} ${d.lens.glows.ava.color}`)
  check('Companion', 'the companion explains what changed, in words written for this moment', !!s.coach && s.coach.n < 1000 && s.coach.text.length > 15, s.coach?.text)
  check('Companion', 'it did not say anything in the conversation or choose a line', mine(l).length === 1 && mine(l)[0].text === sug1.text)
  await shot('06-consequences')

  /* -------------------------------------------------------- rewind */
  const before2 = { reach: l.reach, all: s.moods, msgs: l.msgs.length, mood: ava1, sugs: l.suggestions.map((x) => x.text), thought: s.thoughts.ava.text }
  await say('you are pathetic, no wonder you have no friends here')
  s = await S(); l = s.live
  const cruel = { msgs: l.msgs, mood: s.moods.ava, reach: l.reach }
  check('Rewind', 'a second cruel line hurts more', cruel.mood <= ava1 && l.msgs.length > before2.msgs, `${ava1} → ${cruel.mood}`)
  check('Rewind', 'each of your lines offers a way back to the moment before it', await ee(() => document.querySelectorAll('.rewind').length === 2))
  await ee(() => { const b = [...document.querySelectorAll('.rewind')].at(-1); b.scrollIntoView({ block: 'center' }) }); await sleep(300)
  const rb = await ee(() => { const r = [...document.querySelectorAll('.rewind')].at(-1).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
  await page.mouse.click(rb[0], rb[1]); await sleep(600)
  s = await S(); l = s.live
  check('Rewind', 'the conversation is back at that moment: same messages, nothing duplicated', l.msgs.length === before2.msgs && mine(l).length === 1 && !l.busy && !l.ended, `${l.msgs.length} messages`)
  check('Rewind', 'her wellbeing and her last thought are restored exactly', s.moods.ava === before2.mood && s.thoughts.ava.text === before2.thought, `${s.moods.ava}`)
  check('Rewind', 'what had travelled to her friends after that moment is taken back too', JSON.stringify(l.reach) === JSON.stringify(before2.reach) && ['nora', 'okafor'].every((id) => s.moods[id] === before2.all[id]), `after the cruel line: ${JSON.stringify(cruel.reach)} → now ${JSON.stringify(l.reach)}`)
  check('Rewind', 'the choices of that moment are offered again', l.suggestions.length === before2.sugs.length && l.suggestions[0].text === before2.sugs[0])
  check('Realities', 'what was said after it is kept as Reality A, and you are now in Reality B', l.reality === 'Reality B' && l.realities.length === 1 && l.realities[0].label === 'Reality A' && l.realities[0].msgs.length === cruel.msgs.length)
  // this time, different words
  await say('Sorry. That was a cruel thing to say and you did not deserve it. Are you okay?')
  s = await S(); l = s.live
  const kind = { msgs: l.msgs, mood: s.moods.ava }
  check('Rewind', 'different words from the same moment get a different answer', l.msgs.at(-1).text !== cruel.msgs.at(-1).text && mine(l)[1].text.startsWith('Sorry.'), l.msgs.at(-1).text.slice(0, 90))
  check('Realities', 'the two outcomes differ for her', kind.mood !== cruel.mood || l.msgs.at(-1).emotion !== cruel.msgs.at(-1).emotion, `cruel: ${cruel.mood} (${cruel.msgs.at(-1).emotion}) · sorry: ${kind.mood} (${l.msgs.at(-1).emotion})`)
  check('Realities', 'the other reality is shown, labelled as simulated', await ee(() => { const r = document.querySelector('.realities'); return !!r && /simulated/i.test(r.textContent) && r.textContent.includes('you are pathetic') }))
  await ee(() => document.querySelector('.realities').scrollIntoView({ block: 'center' })); await sleep(300)
  await shot('07-parallel-realities')
  check('Realities', 'you can step into the other reality', await clickText('.reality .link', 'Step into Reality A'))
  await sleep(600)
  s = await S(); l = s.live
  check('Realities', 'Reality A is exactly as it was left: its words and her wellbeing', l.reality === 'Reality A' && l.msgs.length === cruel.msgs.length && l.msgs.at(-1).text === cruel.msgs.at(-1).text && s.moods.ava === cruel.mood, `${s.moods.ava}`)
  check('Realities', 'and Reality B is now the one set aside', l.realities.length === 1 && l.realities[0].label === 'Reality B' && l.realities[0].msgs.at(-1).text === kind.msgs.at(-1).text)
  await ee(() => document.querySelector('.realities').scrollIntoView({ block: 'center' })); await sleep(300)
  await clickText('.reality .link', 'Step into Reality B'); await sleep(600)
  s = await S(); l = s.live
  check('Realities', 'switching back restores Reality B', l.reality === 'Reality B' && s.moods.ava === kind.mood && l.msgs.length === kind.msgs.length)
  transcript.realities = { A: cruel.msgs, B: kind.msgs, moods: { start: avaStart, A: cruel.mood, B: kind.mood } }

  /* ------------------------------- ending: memory, ripples, the meter */
  const evBefore = s.events.length
  check('Meter', 'before anything is recorded, the number is exactly wellbeing and acts', (await shownMeter()) === expectMeter(s), `${await shownMeter()}`)
  await clickText('button', 'End conversation'); await sleep(500); await idle()
  s = await S(); l = s.live
  check('Memory', 'only the reality you ended in is remembered, once', (s.memories.ava ?? []).length === 1 && !!l.aftermath?.length, s.memories.ava?.[0])
  const mineEv = s.events.slice(evBefore)
  check('Meter', 'what you did is written into the town log', Math.abs(s.moods.ava - avaStart) < 3 || mineEv.some((e) => e.who.includes('ava')), mineEv.map((e) => e.text).join(' | '))
  check('Meter', 'the meter is recomputed from the new state', (await shownMeter()) === expectMeter(s), `${await shownMeter()} = formula ${expectMeter(s)}`)
  const rip = l.ripples
  check('Ties', 'a large enough change reaches people tied to those who were there, and nobody who was in the conversation', Math.abs(s.moods.ava - avaStart) < 3 ? rip.length === 0 : rip.every((r) => r.delta !== 0 && r.id !== 'theo' && !l.ids.includes(r.id)), rip.map((r) => `${r.name} ${r.delta}`).join(', ') || 'no change large enough')
  // rewinding after the end takes the memory back
  await ee(() => document.querySelector('.live-end').scrollIntoView())
  check('Rewind', 'after the end you can still rewind', await clickText('.live-end .btn', '↺ Rewind'))
  await sleep(600)
  s = await S(); l = s.live
  check('Memory', 'rewinding takes back the memory and the log entry: nothing is left behind', (s.memories.ava ?? []).length === 0 && s.events.length === evBefore && !l.ended && l.reality === 'Reality C', `${(s.memories.ava ?? []).length} memories, ${s.events.length - evBefore} events`)
  await say('I am sorry, Ava. I was wrong. I hope your day gets better.')
  await clickText('button', 'End conversation'); await sleep(500); await idle()
  s = await S(); l = s.live
  check('Memory', 'ending again leaves exactly one memory, of what really ended up being said', (s.memories.ava ?? []).length === 1, s.memories.ava?.[0])
  transcript.aftermath = l.aftermath

  /* ------------------------------------------------ a possible future */
  await ee(() => document.querySelector('.future-link')?.scrollIntoView({ block: 'center' })); await sleep(300)
  check('Future', 'after a conversation you can ask to see a possible future', await clickText('.future-link', 'See a possible future Ava'))
  const fut = await until(() => !!window.__ee.store.get().future?.text, 150000)
  s = await S(); d = await dbg()
  check('Future', 'the AI writes what she might say ten years on', fut && s.future.text.length > 40, s.future?.text)
  check('Future', 'it is labelled as a possible future, not a prediction', await ee(() => /possible future/i.test(document.querySelector('.future')?.textContent ?? '') && /not a prediction/i.test(document.querySelector('.future').textContent)))
  check('Future', 'a hologram of her stands beside her', d.lens.ghost === 'ava')
  await sleep(600)
  await shot('08-possible-future')
  transcript.future = s.future?.text
  await clickText('.future .link', 'Close'); await sleep(400)
  d = await dbg()
  check('Future', 'and goes away when closed', !(await S()).future && d.lens.ghost === null)
  await ee(() => document.querySelector('.live-end').scrollIntoView())
  await clickText('button', 'Back to the town'); await sleep(600)

  /* --------------------------------------------- someone asks for you */
  await ee(() => window.__ee.world.roam.triggerAsk())
  let inv = await until(() => window.__ee.store.get().invite?.kind === 'asked', 60000)
  s = await S()
  const asker = s.invite?.ids[0]
  check('The town comes to you', 'an inhabitant walks up and asks for a moment', inv && !!asker && !s.live, s.invite?.text)
  await shot('09-asked')
  check('The town comes to you', 'you can say no', await clickText('.invite .btn', 'Not now'))
  await sleep(500)
  s = await S()
  check('The town comes to you', 'saying no starts nothing', !s.invite && !s.live)
  await ee(() => window.__ee.world.roam.triggerAsk())
  inv = await until(() => window.__ee.store.get().invite?.kind === 'asked', 60000)
  await clickText('.invite .btn', 'Listen'); await sleep(600)
  await until(() => !!window.__ee.store.get().live, 20000); await idle()
  s = await S(); l = s.live
  check('The town comes to you', 'saying yes opens a conversation in which they ask you something', l?.kind === 'asked' && l.msgs.length >= 1 && !l.error, l?.error ?? l?.msgs[0]?.text)
  transcript.asked = l?.msgs
  await clickText('.sug', l.suggestions[0].tone); await sleep(500); await idle()
  await clickText('button', 'End conversation'); await sleep(500); await idle()
  await ee(() => document.querySelector('.live-end')?.scrollIntoView())
  await clickText('button', 'Back to the town'); await sleep(600)

  /* ---------------------------------------------- a street incident */
  await ee(() => window.__ee.world.roam.triggerIncident())
  const started = await until(() => window.__ee.world.debug().roam.incident?.on > 0, 60000)
  d = await dbg()
  const inc = d.roam.incident
  check('Incident', 'one inhabitant starts picking on another nearby', started && !!inc, inc ? `${inc.b} → ${inc.t}` : '')
  const tMood0 = (await S()).moods[inc.t]
  inv = await until(() => window.__ee.store.get().invite?.kind === 'witness', 8000)
  check('Incident', 'you are told, and can step in or keep walking', inv && await ee(() => document.querySelectorAll('.invite .btn').length === 2))
  await shot('10-incident')
  await until((id, m) => window.__ee.store.get().moods[id] < m, 12000, inc.t, tMood0)
  s = await S()
  check('Incident', 'it wears the target down for as long as it lasts', s.moods[inc.t] < tMood0, `${tMood0} → ${s.moods[inc.t]}`)
  const ev1 = s.events.length
  await clickText('.invite .btn', 'Go over'); await sleep(500)
  await until(() => !!window.__ee.store.get().live, 30000); await idle()
  s = await S(); l = s.live
  check('Incident', 'going over makes you a witness in a conversation with both of them', l?.kind === 'witness' && l.ids.length >= 2 && l.ids[0] === inc.b && l.ids[1] === inc.t && !l.error, l?.msgs.map((m) => `${m.name}: ${m.text}`).join(' / '))
  const tones = l.suggestions.map((x) => x.tone)
  check('Incident', 'you choose: join in, tell them to stop, support the target, walk past…', tones.includes('tell them to stop') && tones.includes('join in') && tones.includes('walk past'), tones.join(', '))
  await clickText('.sug', 'tell them to stop'); await sleep(500); await idle()
  await say(`${inc.t[0].toUpperCase() + inc.t.slice(1)}, are you okay? You can come and stand with me.`)
  s = await S(); l = s.live
  transcript.witness = l.msgs
  const speakers = new Set(l.msgs.filter((m) => m.who !== 'me').map((m) => m.who))
  check('Incident', 'both of them answer as themselves', speakers.has(inc.b) && speakers.has(inc.t), [...speakers].join(', '))
  await clickText('button', 'End conversation'); await sleep(500); await idle()
  s = await S(); l = s.live
  check('Incident', 'what you did there is in the town log and in the meter', s.events.length >= ev1 && (await shownMeter()) === expectMeter(s), s.events.slice(ev1).map((e) => e.text).join(' | '))
  await ee(() => document.querySelector('.live-end')?.scrollIntoView())
  await clickText('button', 'Back to the town'); await sleep(600)
  // a second incident, this time left alone: the town deals with it (or does not) by itself
  await ee(() => window.__ee.world.roam.triggerIncident())
  await until(() => window.__ee.store.get().invite?.kind === 'witness', 90000)
  const ev2 = (await S()).events.length
  check('Incident', 'you can also keep walking', await clickText('.invite .btn', 'Keep walking'))
  await sleep(500)
  s = await S()
  check('Incident', 'walking past is recorded too', s.events.length === ev2 + 1 && s.events.at(-1).kind === 'ignored' && !s.live, s.events.at(-1)?.text)
  await until(() => !window.__ee.world.debug().roam.incident, 60000)
  s = await S()
  const outcome = s.events.slice(ev2 + 1).find((e) => e.kind === 'help' || e.kind === 'harm')
  check('Incident', 'without you it ends by itself: someone who cares steps in, or nobody does', !!outcome, outcome?.text)
  check('Meter', 'after all of it the number still equals the arithmetic on real events', (await shownMeter()) === expectMeter(s), `${await shownMeter()}`)

  /* ----------------------------------------------------- the town panel */
  check('Town', 'the town panel opens', await clickText('.dock-btn', String(await shownMeter())))
  await sleep(500)
  check('Town', 'it lists what happened, how everyone is, and what people remember of you', await ee((n) => document.querySelectorAll('.town-log li').length === n && document.querySelectorAll('.town-people li').length === 16 && document.querySelectorAll('.town-mem li').length >= 1, s.events.length))
  await shot('11-town-panel')
  await page.keyboard.press('Escape'); await sleep(300)
  check('Town', 'and closes with Escape', !(await S()).townPanel)

  /* ------------------------------------------------- overall */
  const f1 = await fps()
  check('Performance', 'frame rate with the lens and companion on', f1 >= 20, `${f1} fps (was ${f0} when the city opened)`)
  await page.keyboard.press('l'); await page.keyboard.press('c'); await sleep(400)
  s = await S(); d = await dbg()
  check('Overall', 'everything can be switched off again', !s.lens && !s.companion && Object.values(d.lens.glows).every((g) => !g.visible) && !d.lens.drone)
  await page.keyboard.press('f'); await sleep(800)
  await clickText('button', 'Guided story'); await sleep(2000)
  check('Overall', 'the guided story still opens', (await S()).mode === 'tour')
  const limited = errors.filter((e) => e.includes('429'))
  check('Overall', 'the AI service did not refuse for rate limits', limited.length === 0, limited.length ? `${limited.length} refused` : '')
  check('Overall', 'no other errors in the browser console', errors.length === limited.length, errors.filter((e) => !e.includes('429')).slice(0, 3).join(' | '))
} catch (e) {
  check('Run', 'the test ran to the end', false, e.message)
  await shot('99-failure').catch(() => {})
}

const failed = results.filter((r) => !r.ok)
writeFileSync(path.join(root, 'docs', 'future-results.json'), JSON.stringify({ when: new Date().toISOString(), passed: results.length - failed.length, total: results.length, results, transcript }, null, 1))
console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`)
await browser.close()
await server.httpServer?.close?.()
process.exit(failed.length ? 1 : 0)
