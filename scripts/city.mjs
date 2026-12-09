/**
 * Automated test of the living city: free camera, becoming an inhabitant, and
 * the two sides of bullying with live AI conversations.
 *
 *   npm run build && npm run city
 *
 * It serves the production build, drives the Edge or Chrome installed on this
 * computer the way a visitor would, and checks each behaviour. The
 * conversations are REAL calls to the AI service, so this needs the internet
 * and the key in .env, and the exact sentences differ on every run.
 * Screenshots go to docs/screenshots (city-*.jpg), the result to
 * docs/city-results.json. Exits with an error if any check fails.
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

const server = await preview({ root, preview: { port: 4192 }, logLevel: 'silent' })
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'] })
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
page.on('pageerror', (e) => errors.push(e.message))
await page.setViewport({ width: 1440, height: 810 })

const ee = (fn, ...a) => page.evaluate(fn, ...a)
const shot = (n) => page.screenshot({ path: path.join(shots, `city-${n}.jpg`), type: 'jpeg', quality: 82 })
const st = () => ee(() => { const s = window.__ee.store.get(); return { mode: s.mode, role: s.role, cam: s.cam, me: s.me, selected: s.selected, near: s.near, aiOk: s.aiOk, real: s.realPeople, moods: s.moods, memories: s.memories } })
const dbg = () => ee(() => window.__ee.world.debug())
const live = () => ee(() => { const l = window.__ee.store.get().live; return l && { busy: l.busy, error: l.error, ended: l.ended, wantsOut: l.wantsOut, ids: l.ids, kind: l.kind, msgs: l.msgs, suggestions: l.suggestions, aftermath: l.aftermath } })
const idle = () => page.waitForFunction(() => { const l = window.__ee.store.get().live; return l && !l.busy }, { timeout: 45000 })
/**
 * Click the way a visitor does: with the mouse, on a control they can actually see.
 * Fails if the control is transparent, off the screen or covered by something else.
 */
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
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const say = async (text) => { await page.type('.live-input input', text); await page.keyboard.press('Enter'); await sleep(400); await idle() }
const theirs = (l) => l.msgs.filter((m) => m.who !== 'me')
const mine = (l) => l.msgs.filter((m) => m.who === 'me')

try {
  /* ---------------------------------------------------------------- start */
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.__ee && window.__ee.store.get().ready, { timeout: 120000 })
  await page.waitForFunction(() => window.__ee.store.get().aiOk !== null, { timeout: 20000 }).catch(() => {})
  let s = await st()
  check('Start', 'the realistic people loaded', s.real)
  check('Start', 'the AI service answers', s.aiOk === true)
  check('Start', 'the welcome offers the living city', await clickText('button', 'Explore the living city'))
  await sleep(2500)
  s = await st()
  check('Start', 'the city opens with the free camera', s.mode === 'city' && s.cam === 'fly' && !s.me)
  check('Start', 'the card that explains what to do is visible', await ee(() => { const c = document.querySelector('.city-card'); return !!c && Number(getComputedStyle(c).opacity) > 0.9 && c.getBoundingClientRect().bottom <= innerHeight }))
  await shot('01-free-camera')

  /* --------------------------------------------------------- free camera */
  let a = (await dbg()).camera
  await page.keyboard.down('w'); await sleep(1200); await page.keyboard.up('w'); await sleep(600)
  let b = (await dbg()).camera
  check('Camera', 'W flies forward', dist(a, b) > 2, `${dist(a, b).toFixed(1)} m`)
  await page.keyboard.down('d'); await sleep(800); await page.keyboard.up('d'); await sleep(500)
  a = (await dbg()).camera
  check('Camera', 'D flies sideways', dist(a, b) > 1, `${dist(a, b).toFixed(1)} m`)
  await page.keyboard.down('e'); await sleep(800); await page.keyboard.up('e'); await sleep(500)
  b = (await dbg()).camera
  check('Camera', 'E rises', b[1] - a[1] > 0.8, `${(b[1] - a[1]).toFixed(1)} m`)
  await page.keyboard.down('q'); await sleep(500); await page.keyboard.up('q'); await sleep(500)
  a = (await dbg()).camera
  check('Camera', 'Q descends', a[1] < b[1] - 0.4)
  const yaw0 = await ee(() => window.__ee.world.roam.yaw)
  await page.mouse.move(700, 420); await page.mouse.down(); await page.mouse.move(900, 440, { steps: 8 }); await page.mouse.up(); await sleep(400)
  const yaw1 = await ee(() => window.__ee.world.roam.yaw)
  check('Camera', 'dragging turns the view', Math.abs(yaw1 - yaw0) > 0.1, `${(yaw1 - yaw0).toFixed(2)} rad`)
  b = (await dbg()).camera
  await page.mouse.move(720, 400); await page.mouse.wheel({ deltaY: -600 }); await sleep(900)
  a = (await dbg()).camera
  check('Camera', 'the wheel zooms', dist(a, b) > 0.5, `${dist(a, b).toFixed(1)} m`)
  // smoothness: the camera never jumps more than a couple of metres between two frames while flying
  const jump = await ee(() => new Promise((res) => {
    const w = window.__ee.world; let last = w.debug().camera; let worst = 0; let n = 0
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }))
    const f = () => { const c = w.debug().camera; worst = Math.max(worst, Math.hypot(c[0] - last[0], c[1] - last[1], c[2] - last[2])); last = c; if (++n < 60) requestAnimationFrame(f); else { window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' })); res(worst) } }
    requestAnimationFrame(f)
  }))
  check('Camera', 'movement is smooth, with no jumps', jump < 2, `largest step ${jump.toFixed(2)} m in one frame`)

  /* --------------------------------------------------------- living city */
  const p0 = (await dbg()).roam.people
  await sleep(6000)
  const p1 = (await dbg()).roam.people
  const ids = Object.keys(p1)
  const moved = ids.filter((id) => Math.hypot(p1[id].x - p0[id].x, p1[id].z - p0[id].z) > 0.5)
  const chatting = ids.filter((id) => p1[id].state === 'chat')
  const states = new Set(ids.map((id) => p1[id].state))
  check('Living city', 'sixteen inhabitants are in the town', ids.length === 16, ids.length)
  check('Living city', 'people walk around on their own', moved.length >= 3, `${moved.length} moved in 6 s`)
  check('Living city', 'people stop and talk to each other', chatting.length >= 2, `${chatting.length} in a conversation`)
  check('Living city', 'they are not all doing the same thing', states.size >= 2, [...states].join(', '))
  const f1 = await fps()
  check('Performance', 'the open city runs at a usable frame rate', f1 >= 24, `${f1} fps`)

  /* ------------------------------------------------- select and become */
  // someone else may be standing in front of her at that instant; a visitor would simply click again
  for (let i = 0; i < 4; i++) {
    await ee(() => { window.__ee.store.set({ selected: null }); window.__ee.cityDirector.lookAt('ava') }); await sleep(1800)
    const sc = (await dbg()).roam.people.ava.screen
    await page.mouse.click(sc[0], sc[1]); await sleep(500)
    s = await st()
    if (s.selected === 'ava') break
  }
  check('Select', 'clicking a person in the 3D view selects them', s.selected === 'ava', s.selected)
  check('Select', 'their card shows who they are', await ee(() => !!document.querySelector('.city-card h2')?.textContent.includes('Ava')))
  await shot('02-selected')
  check('Select', '“Become Ava” takes over her body', await clickText('button', 'Become'))
  await sleep(1800)
  s = await st()
  check('Select', 'the camera follows the chosen person', s.cam === 'walk' && s.me === 'ava')
  let me0 = (await dbg()).roam.people.ava
  // she may be standing against a bench or a wall: like a visitor, try another way if the first is blocked
  let me1 = me0
  let walked = 0
  let used = ''
  for (const key of ['w', 'a', 'd', 's']) {
    await page.keyboard.down(key); await sleep(2000); await page.keyboard.up(key); await sleep(300)
    me1 = (await dbg()).roam.people.ava
    walked = Math.hypot(me1.x - me0.x, me1.z - me0.z)
    used = key.toUpperCase()
    if (walked > 1) break
  }
  check('Select', 'the walking keys move her through the town', walked > 1, `${walked.toFixed(1)} m with ${used}`)
  const cam = (await dbg()).camera
  check('Select', 'the camera stays behind her', Math.hypot(cam[0] - me1.x, cam[2] - me1.z) < 9, `${Math.hypot(cam[0] - me1.x, cam[2] - me1.z).toFixed(1)} m away`)
  await shot('03-walking')

  /* ------------------------------------------------ Test 2 · the target */
  check('Target', 'the role is “Be the target”', s.role === 'victim')
  await ee(() => window.__ee.world.roam.triggerBully())
  await page.waitForFunction(() => Object.values(window.__ee.world.debug().roam.people).some((p) => p.state === 'approach'), { timeout: 15000 }).catch(() => {})
  const comer = Object.entries((await dbg()).roam.people).find(([, p]) => p.state === 'approach')
  check('Target', 'another inhabitant walks up to you', !!comer, comer?.[0])
  await sleep(2000); await shot('04-approach')
  await page.waitForFunction(() => window.__ee.store.get().live, { timeout: 60000 })
  await idle()
  let l = await live()
  transcript.target = l
  check('Target', 'they start talking, written by the AI', l.kind === 'bullied' && theirs(l).length >= 1 && !l.error, theirs(l)[0]?.text.slice(0, 90))
  // player authority: leave the keyboard alone and see whether anything is said or decided for you
  await sleep(8000)
  const quiet = await live()
  check('Authority', 'after 8 s of silence nothing was said or chosen for you', quiet.msgs.length === l.msgs.length && mine(quiet).length === 0 && !quiet.busy, `${quiet.msgs.length} message(s), ${mine(quiet).length} of yours`)
  check('Authority', 'your turn was not skipped and the talk did not end by itself', !quiet.ended && quiet.suggestions.length >= 5 && await ee(() => !document.querySelector('.live-input input').disabled))
  const tones = l.suggestions.map((x) => x.tone)
  check('Target', 'six kinds of response are offered', ['defend', 'confident', 'ask to stop', 'say how it feels', 'ignore', 'seek help'].every((t) => tones.includes(t)), tones.join(' | '))
  const bullyId = l.ids[0]
  const emo = (await dbg()).roam.people[bullyId].emo
  check('Target', 'the bully’s face and body show a feeling', emo && emo !== 'neutral', emo)
  await shot('05-bullied')
  const firstSug = l.suggestions.map((x) => x.text).join('|')
  const picked = l.suggestions.find((x) => x.tone === 'ask to stop')?.text
  await clickText('.sug', 'ask to stop'); await sleep(400); await idle()
  l = await live()
  check('Authority', 'the line you picked is said word for word', mine(l).length === 1 && mine(l)[0].text === picked, mine(l)[0]?.text)
  check('Target', 'they react to “ask to stop”', theirs(l).length >= 2, theirs(l).at(-1)?.text.slice(0, 90))
  check('Target', 'the suggestions change with the conversation', l.suggestions.map((x) => x.text).join('|') !== firstSug)
  await say('Why do you keep doing this to me? I never did anything to you.')
  l = await live()
  check('Target', 'they answer a sentence typed freely', l.msgs.at(-1)?.who !== 'me' && !l.error, l.msgs.at(-1)?.text.slice(0, 90))
  check('Authority', 'what you typed is said exactly as written', mine(l).length === 2 && mine(l)[1].text === 'Why do you keep doing this to me? I never did anything to you.', mine(l)[1]?.text)
  {
    await clickText('.sug', 'seek help'); await sleep(400); await idle()
    l = await live()
    check('Target', 'seeking help brings a second person into the talk', l.ids.length >= 2, l.ids.join(' + '))
    check('Target', 'the helper speaks', l.msgs.some((m) => m.who === l.ids[1]), l.msgs.filter((m) => m.who === l.ids[1]).at(-1)?.text.slice(0, 90))
    await shot('06-help')
  }
  l = await live()
  check('Authority', 'as the target, the conversation stays open until you end it', !l.ended && mine(l).length === 3, `${l.msgs.length} messages, ${mine(l).length} yours`)
  await clickText('button', 'End conversation'); await sleep(400)
  await page.waitForFunction(() => window.__ee.store.get().live?.aftermath, { timeout: 45000 })
  l = await live()
  transcript.target = l
  check('Target', 'afterwards each person’s thought and wellbeing are shown', l.aftermath.length >= 1 && l.aftermath.every((x) => x.thought && typeof x.mood === 'number'), l.aftermath.map((x) => `${x.name} ${x.mood}`).join(', '))
  await shot('07-target-after')
  await clickText('button', 'Back to the town'); await sleep(500)
  check('Target', 'the conversation closes and you can walk on', !(await live()) && (await st()).cam === 'walk')

  /* ------------------------------------------------- switching roles */
  await page.keyboard.press('f'); await sleep(1200)
  s = await st()
  check('Switch', 'F leaves the body and returns to the free camera', s.cam === 'fly' && !s.me)
  await ee(() => document.querySelector('.persp-btn.p-leo').click()); await sleep(300)
  check('Switch', '“Be the bully” switches the role without reloading', (await st()).role === 'bully')

  /* -------------------------------------------------- Test 1 · the bully */
  await ee(() => { window.__ee.store.set({ selected: 'theo' }); window.__ee.cityDirector.become('theo') }); await sleep(1500)
  // walk-up is tested above; here Theo is put beside Kai so the test does not depend on where Kai wandered
  const kai = (await dbg()).roam.people.kai
  await ee((x, z) => window.__ee.world.roam.people.get('theo').place(x + 1.1, z + 0.3, 0), kai.x, kai.z); await sleep(1500)
  s = await st()
  check('Bully', 'standing near someone offers to talk', !!s.near && await ee(() => !!document.querySelector('.talk-prompt')), s.near)
  const target = s.near
  const mood0 = s.moods[target] ?? null
  await page.keyboard.press('e'); await sleep(300)
  await page.waitForFunction(() => window.__ee.store.get().live, { timeout: 10000 })
  await idle()
  l = await live()
  check('Bully', 'the person you approached answers, written by the AI', theirs(l).length >= 1 && !l.error, theirs(l)[0]?.text.slice(0, 90))
  const bt = l.suggestions.map((x) => x.tone)
  check('Bully', 'suggested lines cover the kinds of bullying', ['mock', 'provoke', 'insult', 'intimidate', 'make uncomfortable'].every((t) => bt.includes(t)), bt.join(' | '))
  check('Bully', 'there is always a way to stop (“back off”)', bt.includes('back off'))
  await shot('08-bully-open')
  const sug0 = l.suggestions.map((x) => x.text).join('|')
  await clickText('.sug', 'mock'); await sleep(400); await idle()
  l = await live()
  const react = theirs(l).at(-1)
  check('Bully', 'the target reacts to a suggested line', theirs(l).length >= 2, `${react?.emotion}: ${react?.text.slice(0, 80)}`)
  check('Bully', 'their emotion is named in the panel', await ee(() => !!document.querySelector('.live-head .feel')?.textContent.trim()), await ee(() => document.querySelector('.live-head .feel')?.textContent))
  const emoT = (await dbg()).roam.people[target].emo
  check('Bully', 'their face and posture change with it', emoT && emoT !== 'neutral', emoT)
  check('Bully', 'the suggestions are new each turn', l.suggestions.map((x) => x.text).join('|') !== sug0)
  // speaking instead of typing. A test browser has no microphone, so the browser's recogniser is
  // replaced by a stand-in that "hears" one sentence; everything after that is the real app.
  await ee(() => {
    window.SpeechRecognition = class {
      start() { setTimeout(() => { this.onresult?.({ results: [[{ transcript: 'you talk funny' }]] }); setTimeout(() => this.onend?.(), 150) }, 300) }
      stop() { this.onend?.() }
      abort() {}
    }
    window.__ee.store.set({ live: { ...window.__ee.store.get().live } })
  })
  await sleep(300)
  const micBefore = mine(await live()).length
  check('Voice', 'the chat has a microphone button', await clickText('.mic', ''))
  await sleep(900)
  const boxed = await ee(() => document.querySelector('.live-input input').value)
  check('Voice', 'what was heard is written into the box', boxed === 'You talk funny', boxed)
  check('Voice', 'nothing is sent until you send it yourself', mine(await live()).length === micBefore && !(await live()).busy)
  await page.keyboard.press('Enter'); await sleep(400); await idle()
  l = await live()
  check('Voice', 'the spoken line is said word for word and answered', mine(l).at(-1)?.text === 'You talk funny' && l.msgs.at(-1)?.who !== 'me' && !l.error, l.msgs.at(-1)?.text.slice(0, 80))
  await say('nobody here even likes you, why do you bother coming')
  l = await live()
  check('Bully', 'a freely typed line is understood', l.msgs.at(-1)?.who !== 'me' && !l.error, `${l.msgs.at(-1)?.emotion}: ${l.msgs.at(-1)?.text.slice(0, 80)}`)
  check('Authority', 'as the bully, only your three lines are yours, exactly as chosen, spoken and typed', mine(l).length === 3 && mine(l)[2].text === 'nobody here even likes you, why do you bother coming', mine(l).map((m) => m.text.slice(0, 40)).join(' / '))
  await shot('09-bully-custom')
  const texts = theirs(l).map((m) => m.text)
  check('Bully', 'no reply is repeated', new Set(texts).size === texts.length, `${texts.length} different replies`)
  check('Authority', 'as the bully, the conversation stays open until you end it', !(await live()).ended)
  await clickText('button', 'End conversation'); await sleep(400)
  await page.waitForFunction(() => window.__ee.store.get().live?.aftermath, { timeout: 45000 })
  l = await live()
  transcript.bully = l
  s = await st()
  check('Bully', 'the aftermath shows what it did to them', l.aftermath.length >= 1 && !!l.aftermath[0].thought, `“${l.aftermath[0].thought.slice(0, 90)}”`)
  const recalled = `${l.aftermath[0].thought} ${(s.memories[target] ?? []).at(-1) ?? ''}`
  check('Bully', 'what you typed yourself is in what they remember', /nobody|no one|like|bother/i.test(recalled), recalled.slice(0, 120))
  check('Bully', 'their wellbeing went down, not up', mood0 === null || s.moods[target] <= mood0 || l.aftermath[0].mood < 60, `${mood0 ?? 'start'} → ${s.moods[target]}`)
  check('Bully', 'they keep a memory of it for next time', (s.memories[target] ?? []).length >= 1, (s.memories[target] ?? []).at(-1)?.slice(0, 90))
  check('Bully', 'the ending does not reward the bullying', await ee(() => !/well done|you win|score|points/i.test(document.querySelector('.live')?.textContent ?? '')))
  await shot('10-bully-after')
  await clickText('button', 'Back to the town'); await sleep(500)
  // continuity: talk to the same person again; they should carry the earlier meeting
  // they may be walking away by now, so step up beside them until the talk prompt names them
  // (from a different side each time: someone else may be standing on the first one)
  for (let i = 0; i < 16 && (await st()).near !== target; i++) {
    await ee((id, i) => { const r = window.__ee.world.roam; const p = r.people.get(id).position; const a = i * 1.9; r.people.get('theo').place(p.x + Math.cos(a) * 0.8, p.z + Math.sin(a) * 0.8, 0) }, target, i)
    await sleep(450)
  }
  if ((await st()).near === target) {
    await page.keyboard.press('e'); await sleep(300)
    await page.waitForFunction(() => window.__ee.store.get().live, { timeout: 10000 }); await idle()
    await say('hey. do you remember me?')
    l = await live()
    transcript.again = l
    check('Bully', 'meeting again, they have not forgotten', !l.error && theirs(l).length >= 1, theirs(l).at(-1)?.text.slice(0, 110))
    // now a deliberately bad answer is put in place of the AI's next one: it speaks for you and tries to end the talk
    await ee((npc) => {
      const real = window.fetch
      window.fetch = (u, o) => {
        if (!String(u).includes('api/talk')) return real(u, o)
        window.fetch = real
        const bad = { lines: [{ who: 'theo', text: 'FORCED LINE FOR THE PLAYER' }, { who: 'Theo', text: 'ANOTHER FORCED LINE' }, { who: npc, text: 'I have to go now.', emotion: 'anxious' }], player_emotion: 'happy', suggestions: [{ tone: 'back off', text: 'Fine. Go.' }], end: true }
        return Promise.resolve(new Response(JSON.stringify({ content: JSON.stringify(bad) }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      }
    }, target)
    const before = mine(l).length
    await say('wait')
    l = await live()
    check('Authority', 'a line the AI writes for your character is thrown away', !l.msgs.some((m) => /FORCED/.test(m.text)) && mine(l).length === before + 1 && l.msgs.at(-1)?.text === 'I have to go now.', l.msgs.slice(-2).map((m) => m.who + ': ' + m.text).join(' / '))
    check('Authority', 'the AI cannot end the conversation: it only says the person wants to go', !l.ended && !!l.wantsOut && await ee(() => /wants to go/.test(document.querySelector('.live')?.textContent ?? '') && !document.querySelector('.live-input input').disabled), l.wantsOut)
    await shot('12-wants-to-go')
    await clickText('button', 'End conversation'); await sleep(400)
    await page.waitForFunction(() => window.__ee.store.get().live?.aftermath || window.__ee.store.get().live?.error, { timeout: 45000 }).catch(() => {})
    await clickText('button', 'Back to the town'); await sleep(400)
  } else check('Bully', 'meeting again, they have not forgotten', false, 'could not get near them again')

  /* --------------------------------------- click a person to go and talk */
  {
    // turn to face the nearest person who is a short walk away, as a visitor would, then click on them
    const pick = Object.entries((await dbg()).roam.people).filter(([id, p]) => id !== 'theo' && p.d > 5 && p.d < 25).sort((x, y) => x[1].d - y[1].d)[0]
    let far = null
    if (pick) {
      await ee((id) => { const r = window.__ee.world.roam; const me = r.people.get('theo').position; const o = r.people.get(id).position; r.orbitYaw = Math.atan2(o.x - me.x, o.z - me.z) - Math.PI; r.wantOrbitYaw = null }, pick[0])
      await sleep(1500)
      const p = (await dbg()).roam.people[pick[0]]
      if (p.screen[2] < 1 && p.screen[0] > 40 && p.screen[0] < 1400 && p.screen[1] > 90 && p.screen[1] < 780) far = [pick[0], p]
    }
    if (far) {
      await page.mouse.click(far[1].screen[0], far[1].screen[1])
      await sleep(600)
      const going = await ee(() => window.__ee.world.roam.goTo)
      await page.waitForFunction(() => window.__ee.store.get().live, { timeout: 25000 }).catch(() => {})
      l = await live()
      check('Select', 'clicking a person far away walks you over and opens the talk', !!l && !!going && l.ids[0] === going, `${going} from ${far[1].d.toFixed(1)} m`)
      if (l) { await idle(); await clickText('button', 'End conversation'); await sleep(600); await clickText('button', 'Back to the town').catch(() => {}); await sleep(400); if (await live()) await ee(() => window.__ee.store.set({ live: null })) }
    } else check('Select', 'clicking a person far away walks you over and opens the talk', false, 'nobody in view to click')
  }

  /* ------------------------------------------------- overall and return */
  const f2 = await fps()
  check('Performance', 'still a usable frame rate after both roles', f2 >= 24, `${f2} fps`)
  await page.keyboard.press('f'); await sleep(800)
  check('Overall', 'the guided story is one click away', await clickText('button', 'Guided story'))
  await sleep(2000)
  s = await st()
  check('Overall', 'the original guided story still opens', s.mode === 'tour')
  await shot('11-back-to-story')
  const limited = errors.filter((e) => e.includes('429'))
  check('Overall', 'the AI service did not refuse for rate limits', limited.length === 0, limited.length ? `${limited.length} refused` : '')
  check('Overall', 'no other errors in the browser console', errors.length === limited.length, errors.filter((e) => !e.includes('429')).slice(0, 3).join(' | '))
} catch (e) {
  check('Run', 'the test ran to the end', false, e.message)
  await shot('99-failure').catch(() => {})
}

const failed = results.filter((r) => !r.ok)
writeFileSync(path.join(root, 'docs', 'city-results.json'), JSON.stringify({ when: new Date().toISOString(), passed: results.length - failed.length, total: results.length, results, transcript }, null, 1))
console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`)
await browser.close()
await server.httpServer?.close?.()
process.exit(failed.length ? 1 : 0)
