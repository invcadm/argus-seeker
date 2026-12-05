import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import type { ArgusAlert } from '@/features/argus/data-access/alert-engine'
import type { TokenSnapshot } from '@/features/argus/data-access/token-snapshot'
import { createMmkvCache } from '@/features/cluster/data-access/mmkv-cache'

export const MAX_WATCHED = 25
const MAX_ALERTS = 100
const STORAGE_KEY = 'argus:watch-state'

export interface WatchedToken {
  address: string
  addedAt: string
  name?: string
  symbol?: string
  imageUrl?: string
}

export interface ArgusWatchState {
  alerts: ArgusAlert[]
  snapshots: Record<string, TokenSnapshot>
  watched: WatchedToken[]
}

const EMPTY: ArgusWatchState = { alerts: [], snapshots: {}, watched: [] }

const storage = createMMKV({ id: 'argus' })
const cache = createMmkvCache<ArgusWatchState>({ storage, storageKey: STORAGE_KEY })

function load(): ArgusWatchState {
  const stored = cache.get()
  if (!stored || !Array.isArray(stored.watched)) {
    return EMPTY
  }
  return {
    alerts: Array.isArray(stored.alerts) ? stored.alerts : [],
    snapshots: stored.snapshots ?? {},
    watched: stored.watched,
  }
}

/** Single source of truth for the watchlist, the latest snapshots and the alert feed. */
export const $watchState = atom<ArgusWatchState>(load())

function commit(next: ArgusWatchState) {
  $watchState.set(next)
  cache.set(next)
}

export function addWatchedToken(token: Omit<WatchedToken, 'addedAt'> & { addedAt?: string }) {
  const state = $watchState.get()
  const alreadyWatched = state.watched.some((item) => item.address === token.address)
  if (alreadyWatched) {
    return
  }
  const watched = [
    { ...token, addedAt: token.addedAt ?? new Date().toISOString() },
    ...state.watched,
  ].slice(0, MAX_WATCHED)
  commit({ ...state, watched })
}

export function removeWatchedToken(address: string) {
  const state = $watchState.get()
  const snapshots = { ...state.snapshots }
  delete snapshots[address]
  commit({
    alerts: state.alerts.filter((alert) => alert.address !== address),
    snapshots,
    watched: state.watched.filter((token) => token.address !== address),
  })
}

export function recordSnapshot(snapshot: TokenSnapshot) {
  const state = $watchState.get()
  commit({ ...state, snapshots: { ...state.snapshots, [snapshot.address]: snapshot } })
}

export function pushAlerts(alerts: ArgusAlert[]) {
  if (alerts.length === 0) {
    return
  }
  const state = $watchState.get()
  const seen = new Set(state.alerts.map((alert) => alert.id))
  const fresh = alerts.filter((alert) => !seen.has(alert.id))
  if (fresh.length === 0) {
    return
  }
  commit({ ...state, alerts: [...fresh, ...state.alerts].slice(0, MAX_ALERTS) })
}

export function clearAlerts() {
  commit({ ...$watchState.get(), alerts: [] })
}

export function isWatched(address: string) {
  return $watchState.get().watched.some((token) => token.address === address)
}
