/**
 * Argus Worker — the off-device vigil.
 *
 * Two roles in one:
 *   1. CoinGecko proxy: any non-/argus path is forwarded to CoinGecko with the
 *      API key attached, so the app never ships a key.
 *   2. Watchdog: a cron trigger polls watched tokens, diffs against the last
 *      snapshot, and stores alerts. The app reads them (and, in production, FCM
 *      wakes the phone).
 *
 * Routes:
 *   GET    /argus/health
 *   GET    /argus/watch            -> { watched: string[] }
 *   POST   /argus/watch            { address }         -> watch a token
 *   DELETE /argus/watch/:address
 *   GET    /argus/alerts           -> { alerts: ArgusAlert[] }
 *   POST   /argus/subscribe        { token }            -> register a push token
 *   *                              -> proxied to CoinGecko
 */

import { diffSnapshots, type ArgusAlert } from './alerts'
import { fetchSnapshot, type TokenSnapshot } from './gecko'

interface Kv {
  get(key: string): Promise<string | null>
  put(key: string, value: string): Promise<void>
}

export interface Env {
  ARGUS_KV: Kv
  COINGECKO_API_KEY: string
  COINGECKO_BASE?: string
  FCM_SERVER_KEY?: string
}

interface WatchState {
  alerts: ArgusAlert[]
  snapshots: Record<string, TokenSnapshot>
  subscribers: string[]
  watched: string[]
}

const STATE_KEY = 'argus:state'
const COINGECKO_BASE = 'https://pro-api.coingecko.com/api/v3'
const MAX_ALERTS = 200

const EMPTY: WatchState = { alerts: [], snapshots: {}, subscribers: [], watched: [] }

async function loadState(env: Env): Promise<WatchState> {
  const raw = await env.ARGUS_KV.get(STATE_KEY)
  if (!raw) {
    return { ...EMPTY }
  }
  try {
    const parsed = JSON.parse(raw) as WatchState
    return {
      alerts: parsed.alerts ?? [],
      snapshots: parsed.snapshots ?? {},
      subscribers: parsed.subscribers ?? [],
      watched: parsed.watched ?? [],
    }
  } catch {
    return { ...EMPTY }
  }
}

async function saveState(env: Env, state: WatchState) {
  await env.ARGUS_KV.put(STATE_KEY, JSON.stringify(state))
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  })
}

async function proxy(request: Request, env: Env, url: URL) {
  const base = (env.COINGECKO_BASE ?? COINGECKO_BASE).replace(/\/+$/, '')
  const target = `${base}${url.pathname}${url.search}`
  const headers = new Headers(request.headers)
  headers.set('x-cg-pro-api-key', env.COINGECKO_API_KEY)
  headers.delete('host')
  const upstream = await fetch(target, { body: request.body, headers, method: request.method })
  return new Response(upstream.body, { headers: upstream.headers, status: upstream.status })
}

async function handleControl(request: Request, env: Env, url: URL): Promise<Response> {
  const route = url.pathname.replace(/^\/argus/, '') || '/'
  const state = await loadState(env)

  if (route === '/health') {
    return json({ ok: true, watched: state.watched.length })
  }

  if (route === '/watch' && request.method === 'GET') {
    return json({ watched: state.watched })
  }

  if (route === '/watch' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as { address?: string } | null
    const address = body?.address?.trim()
    if (!address) {
      return json({ error: 'address required' }, 400)
    }
    if (!state.watched.includes(address)) {
      state.watched = [address, ...state.watched].slice(0, 100)
      await saveState(env, state)
    }
    return json({ watched: state.watched })
  }

  if (route.startsWith('/watch/') && request.method === 'DELETE') {
    const address = decodeURIComponent(route.slice('/watch/'.length))
    state.watched = state.watched.filter((item) => item !== address)
    delete state.snapshots[address]
    state.alerts = state.alerts.filter((alert) => alert.address !== address)
    await saveState(env, state)
    return json({ watched: state.watched })
  }

  if (route === '/alerts' && request.method === 'GET') {
    return json({ alerts: state.alerts })
  }

  if (route === '/subscribe' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as { token?: string } | null
    const token = body?.token?.trim()
    if (token && !state.subscribers.includes(token)) {
      state.subscribers = [token, ...state.subscribers].slice(0, 500)
      await saveState(env, state)
    }
    return json({ subscribers: state.subscribers.length })
  }

  return json({ error: 'not found' }, 404)
}

async function runVigil(env: Env) {
  const state = await loadState(env)
  if (state.watched.length === 0) {
    return
  }

  const freshAlerts: ArgusAlert[] = []
  for (const address of state.watched) {
    try {
      const snapshot = await fetchSnapshot(env, address)
      const previous = state.snapshots[address]
      freshAlerts.push(...diffSnapshots(previous, snapshot))
      state.snapshots[address] = snapshot
    } catch (error) {
      console.error(`vigil failed for ${address}`, error)
    }
  }

  if (freshAlerts.length > 0) {
    state.alerts = [...freshAlerts, ...state.alerts].slice(0, MAX_ALERTS)
    await sendPush(env, state, freshAlerts)
  }
  await saveState(env, state)
}

/** Optional FCM delivery. Without FCM_SERVER_KEY this is a no-op (the app still reads /argus/alerts). */
async function sendPush(env: Env, state: WatchState, alerts: ArgusAlert[]) {
  if (!env.FCM_SERVER_KEY || state.subscribers.length === 0) {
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
        headers: { authorization: `key=${env.FCM_SERVER_KEY}`, 'content-type': 'application/json' },
        method: 'POST',
      }).catch((error) => console.error('push failed', error)),
    ),
  )
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/argus')) {
      return handleControl(request, env, url)
    }
    return proxy(request, env, url)
  },
  async scheduled(_event: unknown, env: Env) {
    await runVigil(env)
  },
}
