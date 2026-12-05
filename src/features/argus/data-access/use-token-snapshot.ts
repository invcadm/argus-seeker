import { useQuery } from '@tanstack/react-query'

import { argusConfig } from '@/features/argus/data-access/argus-config'
import { fetchTokenSnapshot } from '@/features/argus/data-access/token-snapshot'

/** Reads a single token snapshot. Shares its query key with the watcher, so the
 *  detail screen reuses the same cache the vigil keeps warm. */
export function useTokenSnapshot(address: string, enabled = true) {
  return useQuery({
    enabled: enabled && argusConfig.isConfigured && address.trim().length > 0,
    queryFn: () => fetchTokenSnapshot(address),
    queryKey: ['argus', 'snapshot', address],
    staleTime: 30_000,
  })
}
