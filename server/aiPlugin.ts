/**
 * The only place that knows the AI key.
 *
 * A tiny Vite plugin: the page calls `/api/talk` on this computer, and this
 * code forwards the conversation to Groq with the key from `.env`. The key
 * never reaches the browser. Works under `npm run dev` and `npm run preview`.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { loadEnv } from 'vite'

interface Msg { role: 'system' | 'user' | 'assistant'; content: string }

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (c) => {
      data += c
      if (data.length > 200_000) reject(new Error('too large'))
    })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

export function aiPlugin(): Plugin {
  let key = ''
  let model = 'openai/gpt-oss-120b'
  /** Other models on the same key, each with its own per-minute allowance, used when the first is busy. */
  let backups: string[] = []
  const busyUntil = new Map<string, number>()

  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = (req.url ?? '').split('?')[0]
    if (path.endsWith('/api/health')) return send(res, 200, { ok: !!key, model: key ? model : null, backups: key ? backups : [] })
    if (!path.endsWith('/api/talk')) return next()
    if (req.method !== 'POST') return send(res, 405, { error: 'POST only' })
    if (!key) return send(res, 503, { error: 'No AI key. Put GROQ_API_KEY in the .env file next to package.json and restart.' })
    try {
      const { messages, max } = JSON.parse(await readBody(req)) as { messages: Msg[]; max?: number }
      if (!Array.isArray(messages) || !messages.length) return send(res, 400, { error: 'messages missing' })
      // the service counts the room asked for the answer against the per-minute allowance, so ask for no more than needed
      const room = Math.max(200, Math.min(1400, Math.round(Number(max) || 1000)))
      const call = (m: string) => fetch(GROQ_URL, {
        method: 'POST',
        signal: AbortSignal.timeout(40_000),
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: m,
          messages: messages.slice(-40).map((x) => ({ role: x.role, content: String(x.content).slice(0, 6000) })),
          temperature: 0.85,
          max_completion_tokens: room,
          ...(m.startsWith('openai/') ? { reasoning_effort: 'low' } : {}),
          response_format: { type: 'json_object' },
        }),
      })
      // The free tier allows each model a fixed number of tokens per minute. When the
      // first model has used its minute, ask the next one at once instead of making the
      // visitor wait; only when all of them are busy, wait as long as the service asks.
      let r: Response | null = null
      let used = model
      let done = false
      for (let round = 0; round < 4; round++) {
        let wait = 25
        for (const m of [model, ...backups]) {
          const now = Date.now()
          if ((busyUntil.get(m) ?? 0) > now) { wait = Math.min(wait, ((busyUntil.get(m) ?? 0) - now) / 1000); continue }
          let x: Response
          try { x = await call(m) } catch (e) { if (m === model && !backups.length) throw e; continue }
          // the first model gives the best answers: if it is free again in a moment, wait for it
          if (x.status === 429 && m === model && round === 0 && (Number(x.headers.get('retry-after')) || 9) <= 4) {
            await new Promise((ok) => setTimeout(ok, (Number(x.headers.get('retry-after')) || 1) * 1000 + 200))
            try { x = await call(m) } catch { continue }
          }
          if (x.status === 429) {
            const after = Math.min(25, Math.max(1, Number(x.headers.get('retry-after')) || 5))
            busyUntil.set(m, Date.now() + after * 1000)
            wait = Math.min(wait, after)
            r = x
            continue
          }
          // a backup that cannot do the job (unknown model, malformed answer) is skipped, not reported
          if (!x.ok && m !== model) { busyUntil.set(m, Date.now() + 60_000); continue }
          r = x; used = m; done = true
          break
        }
        if (done) break
        await new Promise((ok) => setTimeout(ok, Math.max(1, wait) * 1000 + 300))
      }
      if (!r) return send(res, 502, { error: 'The AI service could not be reached.' })
      const text = await r.text()
      if (!r.ok) return send(res, r.status === 429 ? 429 : 502, { error: `AI service answered ${r.status}`, detail: text.slice(0, 300) })
      const content = JSON.parse(text).choices?.[0]?.message?.content ?? ''
      send(res, 200, { content, model: used })
    } catch (e) {
      send(res, 502, { error: (e as Error).name === 'AbortError' || (e as Error).name === 'TimeoutError' ? 'The AI service took too long.' : `AI request failed: ${(e as Error).message}` })
    }
  }

  return {
    name: 'empathy-ai',
    config(c, { mode }) {
      // the .env sits next to package.json, wherever the server was started from
      const here = fileURLToPath(new URL('..', import.meta.url))
      const env = { ...loadEnv(mode, process.cwd(), ''), ...loadEnv(mode, c.root ?? here, ''), ...loadEnv(mode, here, '') }
      key = env.GROQ_API_KEY ?? ''
      model = env.GROQ_MODEL || model
      backups = (env.GROQ_BACKUP_MODELS ?? 'openai/gpt-oss-20b,qwen/qwen3.8-27b').split(',').map((x) => x.trim()).filter((x) => x && x !== model)
    },
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}
