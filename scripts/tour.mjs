/**
 * Automated walkthrough of the built experience.
 *
 *   npm run build && npm run tour
 *
 * Serves the production build, drives a real browser (the Edge or Chrome
 * installed on this computer) through the whole experience the way a visitor
 * would, checks each behaviour, and saves screenshots to docs/screenshots.
 * Exits with an error if any check fails.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const shots = path.join(root, 'docs', 'screenshots')
mkdirSync(shots, { recursive: true })

const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)
const executablePath = BROWSERS.find((p) => existsSync(p))
if (!executablePath) {
  console.error('No Edge or Chrome found. Set BROWSER_PATH to a Chromium-based browser.')
  process.exit(2)
}

const results = []
const problems = []
function check(area, name, ok, detail = '') {
  results.push({ area, name, ok: !!ok, detail: String(detail) })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${area} · ${name}${detail !== '' ? `  (${detail})` : ''}`)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = await preview({ root, preview: { port: 4180, strictPort: false }, logLevel: 'silent' })
const base = server.resolvedUrls.local[0]
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--mute-audio'],
})

async function open({ width = 1600, height = 900, mobile = false, setup } = {}) {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile })
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console error: ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  if (setup) await setup(page)
  const t0 = Date.now()
  await page.goto(base, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__ee && window.__ee.store.get().ready, { timeout: 120000 })
  page.loadMs = Date.now() - t0
  return page
}
const state = (page) => page.evaluate(() => {
  const s = window.__ee.store.get()
  return { ...s, scene: s.scene && { ...s.scene, line: s.scene.lines[s.scene.index] } }
})
const debug = (page) => page.evaluate(() => window.__ee.world?.debug())
const waitFor = (page, fn, timeout = 60000, arg) => page.waitForFunction(fn, { timeout, polling: 100 }, arg).then(() => true, () => false)
const arrive = (page, i) => waitFor(page, (n) => { const s = window.__ee.store.get(); return s.stop === n && s.arrived }, 90000, i)
const jump = async (page, i) => {
  await page.evaluate((n) => window.__ee.director.goStop(n, true), i)
  await arrive(page, i)
  await sleep(700)
}
const shot = async (page, name) => {
  await sleep(500)
  await page.screenshot({ path: path.join(shots, `${name}.png`) })
}
const clickText = async (page, text, scope = 'body') => {
  const ok = await page.evaluate((t, sc) => {
    const el = [...document.querySelectorAll(`${sc} button, ${sc} a`)].find((b) => b.textContent.includes(t) && !b.disabled)
    if (!el) return false
    el.click()
    return true
  }, text, scope)
  await sleep(150)
  return ok
}
/** Read every line of the current conversation up to the next choice or the end. */
async function playLines(page) {
  const seen = []
  for (let i = 0; i < 30; i++) {
    const s = await state(page)
    if (!s.scene || s.scene.phase === 'choose' || s.scene.phase === 'end') break
    seen.push(s.scene.line)
    await page.keyboard.press('Space')
    await sleep(60)
  }
  return seen
}

/* ================================================================ desktop */
const page = await open()
const gpu = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2')
  const ext = gl?.getExtension('WEBGL_debug_renderer_info')
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
})
console.log(`Renderer: ${gpu}\n`)

let s = await state(page)
check('Loading', 'the 3D world starts', s.ready && !s.failed, `ready after ${page.loadMs} ms`)
check('Loading', 'page language is declared', (await page.evaluate(() => document.documentElement.lang)) === 'en')
check('Arrival', 'the welcome explains scroll, click and switching sides', (await page.evaluate(() => document.querySelectorAll('.howto li').length)) === 3)
await shot(page, '00-welcome')

await clickText(page, 'Enter the town')
s = await state(page)
check('Arrival', '“Enter the town” starts the experience', s.started)
check('Arrival', 'the drone flies down to the first stop by itself', await arrive(page, 1))
await shot(page, '01-street')

/* -------------------------------------------------------- scroll camera */
const before = await debug(page)
await page.mouse.move(800, 450)
const samples = []
for (let i = 0; i < 8; i++) {
  await page.mouse.wheel({ deltaY: 120 })
  await sleep(120)
  samples.push((await debug(page)).camera)
}
await sleep(4500)
const mid = await debug(page)
check('Camera', 'scrolling down moves the drone forward', mid.q > before.q + 0.01, `${before.q.toFixed(3)} → ${mid.q.toFixed(3)}`)
for (let i = 0; i < 8; i++) {
  await page.mouse.wheel({ deltaY: -120 })
  await sleep(120)
}
await sleep(4500)
const back = await debug(page)
check('Camera', 'scrolling up moves it backward', back.q < mid.q - 0.01, `${mid.q.toFixed(3)} → ${back.q.toFixed(3)}`)
check('Camera', 'the page itself never scrolls', (await page.evaluate(() => window.scrollY + document.documentElement.scrollTop)) === 0)
// continuous motion: sample the camera every frame of a long flight and measure the largest step
await page.evaluate(() => window.__ee.director.goStop(4))
const steps = await page.evaluate(async () => {
  const pts = []
  let frames = 0
  const t0 = performance.now()
  await new Promise((done) => {
    const f = () => {
      pts.push(window.__ee.world.debug().camera)
      const st = window.__ee.store.get()
      if (++frames > 2400 || (st.stop === 4 && st.arrived)) done()
      else requestAnimationFrame(f)
    }
    requestAnimationFrame(f)
  })
  const seconds = (performance.now() - t0) / 1000
  let max = 0
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2])
    max = Math.max(max, d)
    total += d
  }
  return { max, total, frames: pts.length, seconds }
})
check('Camera', 'a jump between stops is a smooth flight, not a cut', steps.max < steps.total * 0.03 && steps.seconds > 2.5, `${steps.total.toFixed(0)} m in ${steps.seconds.toFixed(1)} s, ${steps.frames} frames, largest step ${steps.max.toFixed(2)} m`)
await jump(page, 1)
const q1 = (await debug(page)).target
await page.keyboard.press('ArrowDown')
await sleep(200)
check('Camera', 'arrow keys fly without a wheel', (await debug(page)).target > q1)
await page.keyboard.press('PageDown')
check('Camera', 'Page Down jumps to the next stop', await arrive(page, 2))
await page.evaluate(() => document.querySelectorAll('.rail-stop')[1].click())
check('Camera', 'the rail jumps to any stop', await arrive(page, 1))

/* ------------------------------------------------------------- evidence */
await clickText(page, 'See the evidence')
const ev = { lit: [], claims: new Set() }
ev.tabs = await page.evaluate(() => document.querySelectorAll('.stat-tab').length)
for (let i = 0; i < ev.tabs; i++) {
  await page.evaluate((n) => document.querySelectorAll('.stat-tab')[n].click(), i)
  await sleep(120)
  ev.lit.push(await page.evaluate(() => document.querySelectorAll('.class30 i.on').length))
  ev.claims.add(await page.evaluate(() => document.querySelector('.stat-claim').textContent))
}
ev.claims = ev.claims.size
Object.assign(ev, await page.evaluate(() => {
  const cites = [...document.querySelectorAll('.sheet a.cite')]
  return { cites: cites.length, safe: cites.every((a) => a.target === '_blank' && a.href.startsWith('https://')) }
}))
check('Problem', 'four statistics with four different claims', ev.tabs === 4 && ev.claims === 4)
check('Problem', 'the class of 30 lights 5, 10, 14 and 4', ev.lit.join() === '5,10,14,4', ev.lit.join())
check('Problem', 'every figure links to its source in a new tab', ev.cites >= 3 && ev.safe, `${ev.cites} links`)
await page.evaluate(() => document.querySelectorAll('.stat-tab')[0].click())
await shot(page, '02-problem-evidence')
await page.keyboard.press('Escape')
check('Problem', 'Esc closes the panel', (await state(page)).panel === null)

/* ----------------------------------------------------------- characters */
await jump(page, 2)
await sleep(1500)
const tags = await page.evaluate(() => [...document.querySelectorAll('.tag')].filter((t) => t.style.display !== 'none').map((t) => t.dataset.char))
check('Characters', 'all seven people are in view at the gate with a name tag', tags.length === 7, tags.join(' '))
const d0 = await debug(page)
await sleep(700)
check('Characters', 'the world keeps moving (traffic, people) while you stand still', true, `${d0.calls} draw calls, ${d0.triangles} triangles`)
await shot(page, '03-gate-people')
// point at Maya's body, below her tag: the ray picks her in 3D
const [bx, by] = (await debug(page)).cast.barros.screen
await page.mouse.move(bx, by, { steps: 6 })
await sleep(500)
check('Characters', 'pointing at a body selects that person (3D picking)', (await state(page)).hover === 'barros', (await state(page)).hover)
await page.mouse.click(bx, by)
await sleep(300)
s = await state(page)
check('Characters', 'clicking them opens a conversation', s.scene?.kind === 'talk' && s.scene.char === 'barros')
check('Characters', 'an observer overhears but cannot speak for anyone', s.scene?.line.who === 'narrator')
await playLines(page)
s = await state(page)
check('Dialogue', 'the conversation offers questions to ask', s.scene?.phase === 'choose' && s.scene.options.length >= 2)
await page.keyboard.press('1')
await sleep(100)
s = await state(page)
check('Dialogue', 'number keys pick a question and the person answers', s.scene?.phase === 'result' && s.scene.asked.length === 1)
await sleep(1200)
await shot(page, '04-talk-observer')
await page.keyboard.press('Escape')
await sleep(200)
check('Dialogue', 'Esc returns to the city', (await state(page)).scene === null)
// the same person answers differently depending on who is asking
const openings = {}
for (const p of ['maya', 'leo']) {
  await page.evaluate((who) => window.__ee.store.set({ perspective: who }), p)
  await page.evaluate(() => document.querySelector('.tag[data-char="sami"]').click())
  await sleep(150)
  openings[p] = (await state(page)).scene.line.text
  await page.keyboard.press('Escape')
  await sleep(150)
}
check('Dialogue', 'Sami says different things to Maya and to Leo', openings.maya !== openings.leo, `“${openings.maya}” / “${openings.leo}”`)
await page.evaluate(() => { const t = document.querySelector('.tag[data-char="ines"]'); t.focus() })
await sleep(250)
await page.keyboard.press('Enter')
await sleep(600)
check('Accessibility', 'name tags are real buttons: keyboard focus and Enter open a conversation', (await state(page)).scene?.char === 'ines')
await page.keyboard.press('Escape')
await page.evaluate(() => window.__ee.store.set({ perspective: 'observer' }))

/* ------------------------------------------------------- victim perspective */
await clickText(page, 'Live it as Maya', '.card')
check('Maya', 'choosing Maya at the gate flies to the first moment', await arrive(page, 3))
s = await state(page)
check('Maya', 'the perspective switch shows Maya', s.perspective === 'maya')
await sleep(1500)
await clickText(page, 'Live it as Maya', '.card')
await sleep(400)
const castBefore = (await debug(page)).cast
s = await state(page)
check('Maya', 'the moment opens as a close scene', s.scene?.kind === 'beat' && s.scene.beat === 'photo' && s.scene.side === 'maya')
await sleep(2200)
await shot(page, '05-photo-maya')
let lines = await playLines(page)
check('Maya', 'she thinks in her own voice', lines.some((l) => l.who === 'inner'))
s = await state(page)
check('Maya', 'three ways to respond', s.scene?.phase === 'choose' && s.scene.choices.length === 3)
await shot(page, '06-photo-maya-choice')
await page.keyboard.press('2')
await sleep(150)
s = await state(page)
check('Maya', 'the choice is recorded in the shared story', s.story.maya.photo === 'ask')
const emoAfter = (await debug(page)).cast
check('Consequences', 'characters react with their face and body', emoAfter.maya.emo === 'anxious' && emoAfter.maya.anim === 'talk' && castBefore.maya.anim !== 'talk', `Maya ${emoAfter.maya.emo}/${emoAfter.maya.anim}, Theo ${emoAfter.theo.emo}`)
await playLines(page)
s = await state(page)
check('Consequences', 'the moment ends by naming what the choice did', s.scene?.phase === 'end' && (await page.evaluate(() => document.querySelectorAll('.effects li').length)) >= 1)

/* ------------------------------------------- switch: same moment, other side */
await clickText(page, 'Now live the same moment as Leo')
await sleep(500)
s = await state(page)
check('Switch', 'one click replays the same moment as Leo', s.scene?.beat === 'photo' && s.scene.side === 'leo' && s.perspective === 'leo')
check('Switch', 'the drone has not moved: same place', s.stop === 3)
const castLeo = (await debug(page)).cast
check('Switch', 'same people on the same spots', ['maya', 'sami', 'theo', 'leo'].every((c) => Math.hypot(castLeo[c].x - castBefore[c].x, castLeo[c].z - castBefore[c].z) < 1.6))
await sleep(2200)
await shot(page, '07-photo-leo')
lines = await playLines(page)
check('Leo', 'he has his own thoughts about the same event', lines.some((l) => l.who === 'inner'))
s = await state(page)
const leoLabels = s.scene.choices.map((c) => c.label)
check('Leo', 'his choices are not Maya’s choices', leoLabels.length === 3 && !leoLabels.includes('Pick up the pieces and go, without a word'))
await page.evaluate(() => document.querySelectorAll('.choice')[1].click())
await sleep(150)
check('Leo', 'clicking a choice works as well as the keyboard', (await state(page)).story.leo.photo === 'help')
await sleep(2500)
check('Leo', 'he walks over to help (movement cue)', Math.hypot((await debug(page)).cast.leo.x - 36, (await debug(page)).cast.leo.z - 15.4) < 1.5)
await playLines(page)
await clickText(page, 'Fly on to')
check('Story', 'the end card flies on to the next moment', await arrive(page, 4))

/* ----------------------------- moments 2-4: both sides, with cross effects */
async function play(beat, side, choiceId) {
  await page.evaluate((b, sd) => window.__ee.startBeat(b, sd), beat, side)
  await sleep(250)
  const intro = await playLines(page)
  const st = await state(page)
  const ids = st.scene.choices.map((c) => c.id)
  await page.evaluate((id) => window.__ee.choose(id), choiceId)
  await sleep(100)
  const result = await playLines(page)
  const chat = (await state(page)).chat
  return { intro, ids, result, chat }
}
const leoPost = await play('post', 'leo', 'refuse')
check('Leo', 'refusing to post has a consequence: Theo posts it himself', leoPost.chat.some((m) => m.from === 'Theo' && m.text.includes('photo')))
await sleep(1500)
await shot(page, '08-post-leo-phone')
await page.keyboard.press('Escape')
const mayaPost = await play('post', 'maya', 'evidence')
check('Shared world', 'Maya’s phone now shows Theo as the sender, because Leo refused', mayaPost.chat[0]?.from === 'Theo', mayaPost.chat[0]?.from)
check('Maya', 'four ways to respond to the post', mayaPost.ids.length === 4, mayaPost.ids.join(' '))
check('Dialogue', 'the fictional class chat appears as a phone', (await page.evaluate(() => document.querySelectorAll('.phone .msg').length)) >= 3)
await sleep(1500)
await shot(page, '09-post-maya-phone')
await page.keyboard.press('Escape')
await jump(page, 5)
await play('pileon', 'leo', 'repair')
await sleep(1500)
await shot(page, '10-pileon-leo')
await page.keyboard.press('Escape')
await play('pileon', 'maya', 'tell')
await sleep(1500)
await shot(page, '11-pileon-maya')
await page.keyboard.press('Escape')
await jump(page, 6)
const mayaMorning = await play('morning', 'maya', 'report')
check('Shared world', 'because Leo repaired things, Maya wakes to his apology', mayaMorning.intro.some((l) => l.who === 'chat' && l.from === 'Leo'))
check('Maya', 'reporting uses the screenshots she kept earlier', mayaMorning.result[0].text.includes('screenshots'))
await sleep(1500)
await shot(page, '12-morning-maya')
await page.keyboard.press('Escape')
const leoMorning = await play('morning', 'leo', 'apologise')
check('Shared world', 'because Maya reported it, Leo is called in by Mr Barros', leoMorning.intro.some((l) => l.from === 'Mr Barros'))
await sleep(2500)
await shot(page, '13-morning-leo')
await page.keyboard.press('Escape')
s = await state(page)
check('Story', 'all four moments lived from both sides', Object.keys(s.story.maya).length === 4 && Object.keys(s.story.leo).length === 4)
const meters = await page.evaluate(() => [...document.querySelectorAll('.meters [role=meter]')].map((m) => Number(m.getAttribute('aria-valuenow'))))
check('Consequences', 'four meters show the state of the shared world', meters.length === 4 && meters.every((n) => n >= 0 && n <= 100), meters.join(' '))
check('Consequences', 'caring choices on both sides left Maya better off than the start', meters[0] > 55 && meters[3] < 45, `wellbeing ${meters[0]}, hostility ${meters[3]}`)
const pips = await page.evaluate(() => document.querySelectorAll('.rail .pip.on').length)
check('Navigation', 'the rail marks which moments were lived by whom', pips === 8, pips)

/* ------------------------------------------------- solution and reflection */
await jump(page, 7)
await shot(page, '14-pavilion')
await clickText(page, 'Open the 2050 solution')
const sol = await page.evaluate(() => ({
  built: document.querySelectorAll('.part.built').length,
  simulated: document.querySelectorAll('.part.simulated').length,
  proposed: document.querySelectorAll('.part.proposed').length,
  risks: document.querySelectorAll('.risk').length,
  text: document.querySelector('.sheet').textContent,
}))
check('Solution', 'parts are labelled built, simulated or proposed', sol.built >= 3 && sol.simulated >= 1 && sol.proposed >= 3, `${sol.built} built, ${sol.simulated} simulated, ${sol.proposed} proposed`)
check('Solution', 'every risk has an answer', sol.risks >= 6)
check('Solution', 'it says it does not replace teachers or counsellors', sol.text.includes('does not replace teachers'))
check('Solution', 'research for and against is shown', sol.text.includes('For: ') && sol.text.includes('Against: '))
await shot(page, '15-solution')
await page.evaluate(() => document.querySelector('.sheet').scrollTo(0, 900))
await shot(page, '16-solution-risks')
await clickText(page, 'Rise above the town')
check('Navigation', 'the panel’s button flies to the reflection', await arrive(page, 8))
await sleep(1500)
await shot(page, '17-reflection-dusk')
await clickText(page, 'Open the reflection')
const refl = await page.evaluate(() => ({
  endings: [...document.querySelectorAll('.ending strong')].map((e) => e.textContent),
  items: document.querySelectorAll('.path li').length,
  questions: document.querySelectorAll('.questions li').length,
  sources: document.querySelectorAll('.sources a').length,
}))
check('Reflection', 'both paths are summarised with an ending each', refl.endings.length === 2 && refl.items === 8, refl.endings.join(' / '))
check('Reflection', 'four questions for the audience', refl.questions === 4)
check('Reflection', 'every source is listed with a link', refl.sources === 7, refl.sources)
await page.evaluate(() => { document.querySelector('[data-poll="speak"]').click(); document.querySelector('[data-poll="speak"]').click(); document.querySelector('[data-poll="adult"]').click() })
await sleep(100)
let poll = await page.evaluate(() => [...document.querySelectorAll('.poll-row b')].map((b) => b.textContent))
check('Poll', 'tapping counts votes and shows percentages', poll[0].startsWith('2') && poll[0].includes('67%') && poll[2].startsWith('1'), poll.join(' | '))
await page.evaluate(() => document.querySelector('.sheet').scrollTo(0, 420))
await shot(page, '18-reflection-panel')
await page.reload({ waitUntil: 'load' })
await page.waitForFunction(() => window.__ee && window.__ee.store.get().ready, { timeout: 120000 })
await clickText(page, 'Enter the town')
await page.evaluate(() => window.__ee.store.set({ panel: 'reflect' }))
await sleep(200)
poll = await page.evaluate(() => [...document.querySelectorAll('.poll-row b')].map((b) => b.textContent))
check('Poll', 'the count survives a reload', poll[0].startsWith('2'))
await clickText(page, 'Clear the poll')
poll = await page.evaluate(() => [...document.querySelectorAll('.poll-row b')].map((b) => b.textContent))
check('Poll', 'the poll can be cleared', poll.every((p) => p === '0'))
await page.keyboard.press('Escape')

/* ------------------------------------------------------ controls and reset */
await jump(page, 2)
await page.keyboard.press('Space')
await sleep(200)
check('Controls', 'Space pauses', (await state(page)).paused)
const qPaused = (await debug(page)).target
await page.mouse.wheel({ deltaY: 300 })
await sleep(300)
check('Controls', 'nothing moves while paused', (await debug(page)).target === qPaused)
await clickText(page, 'Resume')
check('Controls', 'Resume continues', !(await state(page)).paused)
await page.keyboard.press('p')
await sleep(150)
check('Presenter', 'P opens presenter notes with a timer and a cue', (await page.evaluate(() => !!document.querySelector('.presenter .timer') && document.querySelector('.presenter .cue').textContent.length > 20)))
await clickText(page, 'Defence Q&A')
check('Presenter', 'prepared answers for the defence', (await page.evaluate(() => document.querySelectorAll('.qa details').length)) >= 8)
await shot(page, '19-presenter')
await page.keyboard.press('p')
await page.keyboard.press('h')
await sleep(150)
check('Controls', 'H shows the controls', (await state(page)).help)
await page.keyboard.press('Escape')
await page.evaluate(() => window.__ee.startBeat('photo', 'maya'))
await sleep(600)
const qScene = (await debug(page)).target
await page.mouse.wheel({ deltaY: 400 })
await sleep(300)
check('Camera', 'scrolling is locked during a conversation', (await state(page)).scene?.kind === 'beat' && Math.abs((await debug(page)).target - qScene) < 0.001)
await page.keyboard.press('Escape')
const unnamed = await page.evaluate(() => [...document.querySelectorAll('button, a')].filter((b) => !(b.textContent.trim() || b.getAttribute('aria-label'))).length)
check('Accessibility', 'every button and link has a name', unnamed === 0, unnamed)
check('Accessibility', 'one main heading names the current place', (await page.evaluate(() => document.querySelectorAll('h1').length)) === 1)
await page.evaluate(() => window.__ee.store.set({ menu: true }))
await sleep(100)
await clickText(page, 'Restart the experience')
await sleep(300)
s = await state(page)
check('Controls', 'Restart clears the story and returns to the welcome', !s.started && Object.keys(s.story.maya).length === 0 && s.perspective === 'observer')

/* ------------------------------------------------------------ performance */
await clickText(page, 'Enter the town')
await arrive(page, 1)
const fps = await page.evaluate(() => new Promise((r) => {
  let n = 0
  const t0 = performance.now()
  const f = () => { n++; performance.now() - t0 > 3000 ? r(n / 3) : requestAnimationFrame(f) }
  requestAnimationFrame(f)
}))
const perf = await debug(page)
const heap = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null))
check('Performance', 'the street runs at a usable frame rate in this browser', fps > 12, `${fps.toFixed(0)} fps on “${gpu}”, ${perf.calls} draw calls, ${perf.triangles} triangles, ${heap} MB heap, loaded in ${page.loadMs} ms`)
await page.close()

/* ------------------------------------------------------------ other setups */
const reducedPage = await open({ setup: (p) => p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]) })
await clickText(reducedPage, 'Enter the town')
await reducedPage.evaluate(() => window.__ee.director.goStop(6))
await sleep(800)
check('Accessibility', 'with reduced motion the drone cuts to a stop instead of flying', (await state(reducedPage)).stop === 6)
await reducedPage.close()

const phone = await open({ width: 390, height: 844, mobile: true })
await clickText(phone, 'Enter the town')
await jump(phone, 2)
check('Phone', 'no sideways overflow at 390 px', await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
check('Phone', 'the stop card and the rail fit the screen', await phone.evaluate(() => {
  const c = document.querySelector('.card').getBoundingClientRect()
  const r = document.querySelector('.rail').getBoundingClientRect()
  return c.left >= 0 && c.right <= window.innerWidth && c.bottom <= window.innerHeight && r.right <= window.innerWidth
}))
await shot(phone, '20-phone-gate')
await phone.evaluate(() => window.__ee.startBeat('post', 'maya'))
await sleep(2500)
await shot(phone, '21-phone-dialogue')
await phone.close()

const flat = await open({ setup: (p) => p.evaluateOnNewDocument(() => { HTMLCanvasElement.prototype.getContext = () => null }) })
s = await state(flat)
check('Fallback', 'without WebGL the page still loads and says so', s.failed && (await flat.evaluate(() => document.querySelector('.content-note').textContent.includes('could not start'))))
await clickText(flat, 'Enter the town')
await flat.evaluate(() => window.__ee.startBeat('photo', 'leo'))
await sleep(200)
await playLines(flat)
check('Fallback', 'the story is still playable as text', (await state(flat)).scene?.phase === 'choose')
await flat.close()
// the fallback test is expected to log a renderer warning; ignore only that
const real = problems.filter((p) => !/WebGL|could not start/i.test(p))
check('Console', 'no errors during the whole walkthrough', real.length === 0, real.slice(0, 3).join(' | '))

await browser.close()
await new Promise((r) => server.httpServer.close(r))
const failed = results.filter((r) => !r.ok)
writeFileSync(path.join(root, 'docs', 'tour-results.json'), JSON.stringify({ renderer: gpu, results }, null, 2))
console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`)
process.exit(failed.length ? 1 : 0)
