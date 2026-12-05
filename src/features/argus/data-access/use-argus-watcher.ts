import { useStore } from '@nanostores/react'
import { useQueries } from '@tanstack/react-query'
import { useEffect } from 'react'

import type { ArgusAlert } from '@/features/argus/data-access/alert-engine'
import { diffSnapshots } from '@/features/argus/data-access/alert-engine'
import { $argusSettings, SENSITIVITY_THRESHOLDS } from '@/features/argus/data-access/argus-settings'
import { fetchTokenSnapshot } from '@/features/argus/data-access/token-snapshot'
import { $watchState, pushAlerts, recordSnapshot } from '@/features/argus/data-access/watch-store'

export const ARGUS_DEFAULT_POLL_MS = 60_000

/**
 * Runs the vigil on-device while the app is open: refetches every watched token,
 * diffs against the last snapshot, records new alerts and hands them to `onAlerts`.
 * Cadence and alert sensitivity come from settings. The Worker in server/ runs the
 * same diff off-device.
 */
export function useArgusWatcher({
  onAlerts,
  pollMs,
}: {
  onAlerts?: (alerts: ArgusAlert[]) => void
  pollMs?: number
} = {}) {
  const { watched } = useStore($watchState)
  const settings = useStore($argusSettings)
  const interval = pollMs ?? settings.pollMs
  const thresholds = SENSITIVITY_THRESHOLDS[settings.sensitivity]

  const results = useQueries({
    queries: watched.map((token) => ({
      queryFn: () => fetchTokenSnapshot(token.address),
      queryKey: ['argus', 'snapshot', token.address],
      refetchInterval: interval,
      retry: 1,
      staleTime: interval,
    })),
  })

  useEffect(() => {
    for (const result of results) {
      const data = result.data
      if (!result.isSuccess || !data) {
        continue
      }

      const previous = $watchState.get().snapshots[data.address]
      // Fetched data is stable across renders, so skip once it is already recorded.
      if (previous?.fetchedAt === data.fetchedAt) {
        continue
      }

      const alerts = diffSnapshots(previous, data, thresholds)
      recordSnapshot(data)
      pushAlerts(alerts)
      if (alerts.length > 0) {
        onAlerts?.(alerts)
      }
    }
  }, [results, onAlerts, thresholds])
}
