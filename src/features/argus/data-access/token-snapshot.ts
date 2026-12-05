import { coingeckoGet } from '@/features/argus/data-access/coingecko-client'

export const SOLANA_NETWORK = 'solana'

/** A normalized, comparable view of a token's risk-relevant state at one moment. */
export interface TokenSnapshot {
  address: string
  fetchedAt: string
  name?: string
  symbol?: string
  imageUrl?: string
  coingeckoCoinId?: string
  gtScore?: number
  gtVerified?: boolean
  mintAuthority?: string | null
  freezeAuthority?: string | null
  decimals?: number
  holders?: number
  developerAddress?: string | null
  developerHoldingPercentage?: number
  top10HoldersPercentage?: number
  liquidityUsd?: number
  priceUsd?: number
  change24h?: number
  marketCapUsd?: number
  volume24hUsd?: number
  topPoolAddress?: string
  topPoolName?: string
}

// --- Raw JSON:API-ish shapes (tolerant; the API is the source of truth) ---

interface OnchainInfoResponse {
  data?: {
    attributes?: {
      address?: string
      name?: string
      symbol?: string
      image_url?: string
      coingecko_coin_id?: string
      decimals?: number
      gt_score?: number
      gt_verified?: boolean
      mint_authority?: string | null
      freeze_authority?: string | null
      holders?: number | null
      developer_address?: string | null
      developer_holding_percentage?: number | null
      top_10_holders_percentage?: number | null
    }
  }
}

interface OnchainTokenResponse {
  data?: {
    attributes?: {
      price_usd?: string | number | null
      market_cap_usd?: string | number | null
      fdv_usd?: string | number | null
      total_reserve_in_usd?: string | number | null
      volume_usd?: Record<string, string | number | null> | null
      price_change_percentage?: Record<string, string | number | null> | null
    }
  }
  included?: {
    type?: string
    attributes?: {
      address?: string
      name?: string
      reserve_in_usd?: string | number | null
    }
  }[]
}

interface SimpleTokenPriceResponse {
  data?: {
    attributes?: {
      token_prices?: Record<string, string | number | null>
    }
  }
}

interface TopHoldersResponse {
  data?: {
    attributes?: {
      top_10_holders_percentage?: number | null
      holders?: { percentage?: number | null; amount?: string | number | null }[]
    }
  }
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

function sumTopHolders(holders: { percentage?: number | null }[] | undefined, count: number) {
  if (!holders) {
    return undefined
  }
  const total = holders
    .slice(0, count)
    .map((holder) => toNumber(holder.percentage) ?? 0)
    .reduce((acc, value) => acc + value, 0)
  return total > 0 ? total : undefined
}

function pickTopPool(market: OnchainTokenResponse) {
  const pools = market.included?.filter((item) => item.type === 'pool') ?? []
  let best: { address?: string; name?: string; reserve?: number } | undefined

  for (const pool of pools) {
    const reserve = toNumber(pool.attributes?.reserve_in_usd)
    if (reserve === undefined) {
      continue
    }
    if (!best || reserve > (best.reserve ?? 0)) {
      best = { address: pool.attributes?.address, name: pool.attributes?.name, reserve }
    }
  }

  return best
}

/**
 * Fetch one comparable snapshot. Partial failures are tolerated: a missing
 * holders call (Analyst gate, unindexed token) must not blank the whole snapshot.
 */
export async function fetchTokenSnapshot(address: string): Promise<TokenSnapshot> {
  const addr = address.trim()
  const [infoResult, marketResult, priceResult, holdersResult] = await Promise.all([
    coingeckoGet<OnchainInfoResponse>(`/onchain/networks/${SOLANA_NETWORK}/tokens/${addr}/info`),
    coingeckoGet<OnchainTokenResponse>(`/onchain/networks/${SOLANA_NETWORK}/tokens/${addr}`, { include: 'top_pools' }),
    coingeckoGet<SimpleTokenPriceResponse>(
      `/onchain/simple/networks/${SOLANA_NETWORK}/token_price/${addr}`,
    ).catch(() => ({}) as SimpleTokenPriceResponse),
    coingeckoGet<TopHoldersResponse>(`/onchain/networks/${SOLANA_NETWORK}/tokens/${addr}/top_holders`).catch(
      () => ({}) as TopHoldersResponse,
    ),
  ])

  const info = infoResult.data?.attributes
  const market = marketResult.data?.attributes
  const pool = pickTopPool(marketResult)

  const holdersAttrs = holdersResult.data?.attributes
  const top10 =
    toNumber(holdersAttrs?.top_10_holders_percentage) ?? sumTopHolders(holdersAttrs?.holders, 10)

  const liquidity = toNumber(market?.total_reserve_in_usd) ?? pool?.reserve
  const price =
    toNumber(priceResult.data?.attributes?.token_prices?.[addr]) ?? toNumber(market?.price_usd)
  const change24h = toNumber(market?.price_change_percentage?.h24)

  return {
    address: addr,
    change24h,
    coingeckoCoinId: info?.coingecko_coin_id,
    decimals: info?.decimals,
    developerAddress: info?.developer_address ?? null,
    developerHoldingPercentage: toNumber(info?.developer_holding_percentage),
    fetchedAt: new Date().toISOString(),
    freezeAuthority: info?.freeze_authority ?? null,
    gtScore: toNumber(info?.gt_score),
    gtVerified: info?.gt_verified,
    holders: toNumber(info?.holders),
    imageUrl: info?.image_url,
    liquidityUsd: liquidity,
    marketCapUsd: toNumber(market?.market_cap_usd),
    mintAuthority: info?.mint_authority ?? null,
    name: info?.name,
    priceUsd: price,
    symbol: info?.symbol,
    top10HoldersPercentage: top10,
    topPoolAddress: pool?.address,
    topPoolName: pool?.name,
    volume24hUsd: toNumber(market?.volume_usd?.h24),
  }
}
