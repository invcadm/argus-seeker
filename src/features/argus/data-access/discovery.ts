import { coingeckoGet } from '@/features/argus/data-access/coingecko-client'

export interface DiscoveredToken {
  address: string
  name: string
  liquidityUsd?: number
  change24h?: number
  source: 'new' | 'trending'
}

interface PoolsResponse {
  data?: {
    attributes?: {
      name?: string
      reserve_in_usd?: string | number | null
      price_change_percentage?: Record<string, string | number | null> | null
    }
    relationships?: { base_token?: { data?: { id?: string } } }
  }[]
}

function num(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

function isPresent<T>(value: T | null): value is T {
  return value !== null
}

/** Pool resource ids look like `solana_<mint>`; the mint is what we want to watch. */
function toToken(item: NonNullable<PoolsResponse['data']>[number], source: DiscoveredToken['source']): DiscoveredToken | null {
  const mint = item.relationships?.base_token?.data?.id?.split('_').pop()
  if (!mint) {
    return null
  }
  return {
    address: mint,
    change24h: num(item.attributes?.price_change_percentage?.h24),
    liquidityUsd: num(item.attributes?.reserve_in_usd),
    name: item.attributes?.name ?? 'New pool',
    source,
  }
}

async function fetchPools(path: string, source: DiscoveredToken['source']): Promise<DiscoveredToken[]> {
  const response = await coingeckoGet<PoolsResponse>(path)
  return (response.data ?? [])
    .map((item) => toToken(item, source))
    .filter(isPresent)
    .slice(0, 8)
}

export function fetchNewPools() {
  return fetchPools('/onchain/networks/solana/new_pools', 'new')
}

export function fetchTrendingPools() {
  return fetchPools('/onchain/networks/solana/trending_pools', 'trending')
}
