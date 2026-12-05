import { useQuery } from '@tanstack/react-query'

import { argusConfig } from '@/features/argus/data-access/argus-config'
import { fetchNewPools, fetchTrendingPools } from '@/features/argus/data-access/discovery'

/** Fresh and trending Solana pools, mapped to their base-token mints. */
export function useDiscovery(enabled = true) {
  return useQuery({
    enabled: enabled && argusConfig.isConfigured,
    queryFn: async () => {
      const [newPools, trending] = await Promise.all([
        fetchNewPools().catch(() => []),
        fetchTrendingPools().catch(() => []),
      ])
      return { newPools, trending }
    },
    queryKey: ['argus', 'discovery'],
    staleTime: 60_000,
  })
}
