/**
 * Argus server — the off-device vigil, deployable to Railway (long-lived Node).
 *
 * Two roles in one:
 *   1. CoinGecko proxy: any path not starting with /argus is forwarded to
 *      CoinGecko with the API key attached, so the app never ships a key.
 *   2. Watchdog: an interval polls watched tokens, diffs against the last
 *      snapshot and stores alerts.
 *
 * Routes:
 *   GET    /argus/health
 *   GET    /argus/watch            -> { watched: string[] }
 *   POST   /argus/watch            { address }
 *   DELETE /argus/watch/:address
 *   GET    /argus/alerts           -> { alerts: ArgusAlert[] }
 *   POST   /argus/subscribe        { token }
 *   *                              -> proxied to CoinGecko
 */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { dirname, join } from 'node:path'

import { diffSnapshots, type ArgusAlert } from './alerts'
import type { Env } from './env'
import { fetchSnapshot, type TokenSnapshot } from './gecko'

interface WatchState {
  alerts: ArgusAlert[]
  snapshots: Record<string, TokenSnapshot>
  subscribers: string[]
  watched: string[]
}

const EMPTY: WatchState = { alerts: [], snapshots: {}, subscribers: [], watched: [] }
const MAX_ALERTS = 200
const COINGECKO_BASE = 'https://pro-api.coingecko.com/api/v3'

function env(): Env {
  return {
    COINGECKO_API_KEY: process.env.COINGECKO_API_KEY ?? '',
    COINGECKO_BASE: process.env.COINGECKO_BASE,
    DATA_DIR: process.env.DATA_DIR ?? (process.env.VERCEL ? '/tmp/argus' : './data'),
    FCM_SERVER_KEY: process.env.FCM_SERVER_KEY,
    POLL_INTERVAL_MS: Number(process.env.POLL_INTERVAL_MS ?? 5 * 60 * 1000),
    PORT: Number(process.env.PORT ?? 8080),
  }
}

let state: WatchState = { ...EMPTY }
let stateFile = ''

async function loadState() {
  const config = env()
  stateFile = join(config.DATA_DIR, 'state.json')
  try {
    const parsed = JSON.parse(await readFile(stateFile, 'utf8')) as Partial<WatchState>
    state = {
      alerts: parsed.alerts ?? [],
      snapshots: parsed.snapshots ?? {},
      subscribers: parsed.subscribers ?? [],
      watched: parsed.watched ?? [],
    }
  } catch {
    state = { ...EMPTY }
  }
}

async function saveState() {
  if (!stateFile) {
    return
  }
  try {
    await mkdir(dirname(stateFile), { recursive: true })
    const tmp = `${stateFile}.tmp`
    await writeFile(tmp, JSON.stringify(state))
    await rename(tmp, stateFile)
  } catch (error) {
    console.error('could not persist state', error)
  }
}

function cors() {
  return {
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
    'access-control-allow-origin': '*',
  }
}

function json(res: ServerResponse, body: unknown, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json', ...cors() })
  res.end(JSON.stringify(body))
}

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown> | null> {
  const body = await readBody(req)
  if (body.length === 0) {
    return null
  }
  try {
    return JSON.parse(body.toString('utf8')) as Record<string, unknown>
  } catch {
    return null
  }
}

async function proxy(req: IncomingMessage, res: ServerResponse, url: URL) {
  const config = env()
  const base = (config.COINGECKO_BASE ?? COINGECKO_BASE).replace(/\/+$/, '')
  const method = req.method ?? 'GET'
  const headers: Record<string, string> = {
    accept: 'application/json',
    'x-cg-pro-api-key': config.COINGECKO_API_KEY,
  }
  if (req.headers['content-type']) {
    headers['content-type'] = String(req.headers['content-type'])
  }

  const body = method === 'GET' || method === 'HEAD' ? undefined : await readBody(req)
  const upstream = await fetch(`${base}${url.pathname}${url.search}`, {
    body: body ? (body as unknown as BodyInit) : undefined,
    headers,
    method,
  })
  const text = await upstream.text()

  res.writeHead(upstream.status, {
    'content-type': upstream.headers.get('content-type') ?? 'application/json',
    ...cors(),
  })
  res.end(text)
}

async function handleControl(req: IncomingMessage, res: ServerResponse, url: URL) {
  const route = url.pathname.replace(/^\/argus/, '') || '/'

  if (route === '/health') {
    return json(res, { ok: true, pollMs: env().POLL_INTERVAL_MS, watched: state.watched.length })
  }

  if (route === '/watch' && req.method === 'GET') {
    return json(res, { watched: state.watched })
  }

  if (route === '/watch' && req.method === 'POST') {
    const body = await readJson(req)
    const address = typeof body?.address === 'string' ? body.address.trim() : ''
    if (!address) {
      return json(res, { error: 'address required' }, 400)
    }
    if (!state.watched.includes(address)) {
      state.watched = [address, ...state.watched].slice(0, 100)
      await saveState()
    }
    return json(res, { watched: state.watched })
  }

  if (route.startsWith('/watch/') && req.method === 'DELETE') {
    const address = decodeURIComponent(route.slice('/watch/'.length))
    state.watched = state.watched.filter((item) => item !== address)
    delete state.snapshots[address]
    state.alerts = state.alerts.filter((alert) => alert.address !== address)
    await saveState()
    return json(res, { watched: state.watched })
  }

  if (route === '/alerts' && req.method === 'GET') {
    return json(res, { alerts: state.alerts })
  }

  if (route === '/vigil') {
    await runVigil()
    return json(res, { alerts: state.alerts.length, watched: state.watched.length })
  }

  if (route === '/subscribe' && req.method === 'POST') {
    const body = await readJson(req)
    const token = typeof body?.token === 'string' ? body.token.trim() : ''
    if (token && !state.subscribers.includes(token)) {
      state.subscribers = [token, ...state.subscribers].slice(0, 500)
      await saveState()
    }
    return json(res, { subscribers: state.subscribers.length })
  }

  return json(res, { error: 'not found' }, 404)
}

let vigilRunning = false

async function runVigil() {
  if (vigilRunning || state.watched.length === 0) {
    return
  }
  vigilRunning = true
  try {
    const config = env()
    const fresh: ArgusAlert[] = []
    for (const address of state.watched) {
      try {
        const snapshot = await fetchSnapshot(config, address)
        fresh.push(...diffSnapshots(state.snapshots[address], snapshot))
        state.snapshots[address] = snapshot
      } catch (error) {
        console.error(`vigil failed for ${address}`, error)
      }
    }
    if (fresh.length > 0) {
      state.alerts = [...fresh, ...state.alerts].slice(0, MAX_ALERTS)
      await sendPush(fresh)
    }
    await saveState()
  } finally {
    vigilRunning = false
  }
}

/** Optional FCM delivery. Without FCM_SERVER_KEY this is a no-op; the app still reads /argus/alerts. */
async function sendPush(alerts: ArgusAlert[]) {
  const config = env()
  if (!config.FCM_SERVER_KEY || state.subscribers.length === 0) {
    return
  }
  const top = alerts[0]
  await Promise.all(
    state.subscribers.map((token) =>
      fetch('https://fcm.googleapis.com/fcm/send', {
        body: JSON.stringify({
          data: { address: top.address, count: alerts.length },
          notification: { body: top.message, title: `${top.symbol ?? 'Token'} · ${top.title}` },
          to: token,
        }),
        headers: { authorization: `key=${config.FCM_SERVER_KEY}`, 'content-type': 'application/json' },
        method: 'POST',
      }).catch((error) => console.error('push failed', error)),
    ),
  )
}

let ready: Promise<void> | null = null

/** Loads persisted state once per process (per cold start on serverless). */
export function ensureReady() {
  if (!ready) {
    ready = loadState()
  }
  return ready
}

/** Shared request handler for both the local server and the Vercel function. */
export async function handleRequest(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)

  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors())
    res.end()
    return
  }

  if (url.pathname.startsWith('/argus')) {
    await handleControl(req, res, url)
    return
  }

  await proxy(req, res, url)
}

async function main() {
  await ensureReady()
  const config = env()
  if (!config.COINGECKO_API_KEY) {
    console.warn('COINGECKO_API_KEY is not set — proxy and vigil will fail until it is.')
  }

  const server = createServer((req, res) => {
    handleRequest(req, res).catch((error) => {
      console.error(error)
      json(res, { error: 'request failed' }, 500)
    })
  })

  server.listen(config.PORT, '0.0.0.0', () => {
    console.log(`Argus server listening on :${config.PORT} (poll ${config.POLL_INTERVAL_MS}ms)`)
  })

  setInterval(() => {
    void runVigil()
  }, config.POLL_INTERVAL_MS)
}

// On Vercel, the api/ function imports handleRequest; do not start a listener.
if (!process.env.VERCEL) {
  void main()
}
