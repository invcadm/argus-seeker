import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import { ARGUS_THRESHOLDS, type ArgusThresholds } from '@/features/argus/data-access/alert-engine'
import { createMmkvCache } from '@/features/cluster/data-access/mmkv-cache'

export type Sensitivity = 'relaxed' | 'normal' | 'paranoid'

/** Alert sensitivity presets. `paranoid` fires on small moves; `relaxed` ignores noise. */
export const SENSITIVITY_THRESHOLDS: Record<Sensitivity, ArgusThresholds> = {
  relaxed: {
    concentrationRisePoints: 15,
    devDropPoints: 2,
    holderCollapsePct: -35,
    liquidityDrainPct: -50,
    priceBreakPct: -50,
    priceSpikePct: 300,
  },
  normal: ARGUS_THRESHOLDS,
  paranoid: {
    concentrationRisePoints: 4,
    devDropPoints: 1,
    holderCollapsePct: -10,
    liquidityDrainPct: -15,
    priceBreakPct: -20,
    priceSpikePct: 100,
  },
}

export interface ArgusSettings {
  pollMs: number
  sensitivity: Sensitivity
}

export const POLL_OPTIONS = [
  { label: 'Every minute', value: 60_000 },
  { label: 'Every 5 minutes', value: 300_000 },
  { label: 'Every 15 minutes', value: 900_000 },
] as const

export const SENSITIVITY_OPTIONS: { description: string; label: string; value: Sensitivity }[] = [
  { description: 'Only big moves. Least noise.', label: 'Relaxed', value: 'relaxed' },
  { description: 'Balanced defaults.', label: 'Normal', value: 'normal' },
  { description: 'Small moves fire. Most noise.', label: 'Paranoid', value: 'paranoid' },
]

const DEFAULT: ArgusSettings = { pollMs: 60_000, sensitivity: 'normal' }
const storage = createMMKV({ id: 'argus-settings' })
const cache = createMmkvCache<ArgusSettings>({ storage, storageKey: 'argus:settings' })

function load(): ArgusSettings {
  const stored = cache.get()
  const validSensitivity =
    stored?.sensitivity === 'relaxed' || stored?.sensitivity === 'normal' || stored?.sensitivity === 'paranoid'
  if (!stored || typeof stored.pollMs !== 'number' || !validSensitivity) {
    return DEFAULT
  }
  return stored
}

export const $argusSettings = atom<ArgusSettings>(load())

function commit(next: ArgusSettings) {
  $argusSettings.set(next)
  cache.set(next)
}

export function setPollMs(pollMs: number) {
  commit({ ...$argusSettings.get(), pollMs })
}

export function setSensitivity(sensitivity: Sensitivity) {
  commit({ ...$argusSettings.get(), sensitivity })
}
