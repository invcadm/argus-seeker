import { useStore } from '@nanostores/react'
import { useQueries } from '@tanstack/react-query'
import { useEffect } from 'react'

import type { ArgusAlert } from '@/features/argus/data-access/alert-engine'
import { diffSnapshots } from '@/features/argus/data-access/alert-engine'
import { fetchTokenSnapshot } from '@/features/argus/data-access/token-snapshot'
import { $watchState, pushAlerts, recordSnapshot } from '@/features/argus/data-access/watch-store'

export const ARGUS_DEFAULT_POLL_MS = 60_000

/**
 * Runs the vigil on-device while the app is open: refetches every watched token,
 * diffs against the last snapshot, records new alerts and hands them to `onAlerts`
 * (which wires notifications). The Worker in server/ runs the same diff off-device.
 */
export function useArgusWatcher({
  onAlerts,
  pollMs = ARGUS_DEFAULT_POLL_MS,
}: {
  onAlerts?: (alerts: ArgusAlert[]) => void
  pollMs?: number
} = {}) {
  const { watched } = useStore($watchState)

  const results = useQueries({
    queries: watched.map((token) => ({
      queryFn: () => fetchTokenSnapshot(token.address),
      queryKey: ['argus', 'snapshot', token.address],
      refetchInterval: pollMs,
      retry: 1,
      staleTime: pollMs,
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

      const alerts = diffSnapshots(previous, data)
      recordSnapshot(data)
      pushAlerts(alerts)
      if (alerts.length > 0) {
        onAlerts?.(alerts)
      }
    }
  }, [results, onAlerts])
}
