/**
 * Visual check of the town from fixed viewpoints: `npm run views`.
 * Opens the production build in the installed Edge, flies the free camera to
 * each viewpoint and saves a screenshot in docs/screenshots/view-*.jpg.
 * Add `evening` to also take them in the evening light, or name viewpoints to
 * take only those: `npm run views -- street square evening`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const shots = path.join(root, 'docs', 'screenshots')
const executablePath = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p))

/** name → [camera position, point looked at] */
const VIEWS = {
  drone: [[-70, 85, 150], [5, 0, 20]],
  wide: [[0, 26, 170], [0, 12, 0]],
  street: [[1.5, 2.2, -100], [0, 3.5, -40]],
  homes: [[2, 4.5, -62], [16, 4, -78]],
  shops: [[2.5, 2.4, 40], [-12, 3.6, 12]],
  school: [[14, 5, 2], [48, 5, 16]],
  square: [[-16, 6, 110], [-44, 4, 82]],
  canal: [[-66, 7, 44], [-68, 1, 0]],
  hall: [[-34, 6, 100], [-66, 11, 90]],
  park: [[14, 6, 70], [46, 2, 102]],
  towers: [[66, 9, -34], [84, 13, -78]],
  road: [[-30, 3, 55.5], [20, 2, 54]],
  people: 'nearest pair',
  yard: [[12, 3, 40], [30, 2, 20]],
}

const args = process.argv.slice(2)
const evening = args.includes('evening')
const names = args.filter((a) => a in VIEWS)
const todo = names.length ? names : Object.keys(VIEWS)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = await preview({ root, preview: { port: 4194 }, logLevel: 'silent' })
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'] })
const page = await browser.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
page.on('pageerror', (e) => errors.push(e.message))
await page.setViewport({ width: 1440, height: 810 })
const ee = (fn, ...a) => page.evaluate(fn, ...a)
const look = (p, q) => ee((p, q) => { const r = window.__ee.world.roam; r.flyPos.set(...p); const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; r.yaw = Math.atan2(dx, dz); r.pitch = Math.atan2(dy, Math.hypot(dx, dz)); r.flyVel.set(0, 0, 0) }, p, q)
const fps = () => ee(() => new Promise((res) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t < 2000 ? requestAnimationFrame(f) : res(Math.round(n / 2)) }; requestAnimationFrame(f) }))

try {
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.__ee && window.__ee.store.get().ready, { timeout: 120000 })
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Explore the living city'))?.click())
  await sleep(2500)
  // hide the panels so the pictures show the town
  await page.addStyleTag({ content: '.hud, .card, .dock, .persp, .topbar, .panel, header, aside, section { visibility: hidden !important }' })
  const out = {}
  for (const light of evening ? ['day', 'evening'] : ['day']) {
    await ee((n) => window.__ee.store.set({ night: n }), light === 'evening')
    await sleep(light === 'evening' ? 6000 : 500)
    for (const name of todo) {
      let view = VIEWS[name]
      if (typeof view === 'string') {
        // the two inhabitants standing closest together, seen from a few steps away
        view = await ee(() => {
          const ps = Object.values(window.__ee.world.debug().roam.people)
          let best = null
          for (const a of ps) for (const b of ps) if (a !== b) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (!best || d < best.d) best = { d, a, b } }
          const { a, b, d } = best
          const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2
          const ux = (b.z - a.z) / (d || 1), uz = -(b.x - a.x) / (d || 1)
          const back = Math.max(3.4, d * 0.9)
          return [[mx + ux * back, 1.75, mz + uz * back], [mx, 1.25, mz]]
        })
      }
      await look(...view)
      await sleep(1300)
      await page.screenshot({ path: path.join(shots, `view-${name}${light === 'evening' ? '-evening' : ''}.jpg`), type: 'jpeg', quality: 82 })
      out[`${name}${light === 'evening' ? '-evening' : ''}`] = await fps()
    }
  }
  const info = await ee(() => window.__ee.world.renderer?.info?.render ?? null)
  console.log('fps per view:', JSON.stringify(out))
  if (info) console.log('last frame:', JSON.stringify(info))
  if (errors.length) console.log('console errors:', errors.slice(0, 5))
} finally {
  await browser.close()
  await server.httpServer.close()
}
