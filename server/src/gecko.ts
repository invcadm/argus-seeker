import type { Env } from './index'

export interface TokenSnapshot {
  address: string
  fetchedAt: string
  name?: string
  symbol?: string
  gtScore?: number
  gtVerified?: boolean
  mintAuthority?: string | null
  freezeAuthority?: string | null
  holders?: number
  developerHoldingPercentage?: number
  top10HoldersPercentage?: number
  liquidityUsd?: number
  priceUsd?: number
  change24h?: number
}

const BASE = 'https://pro-api.coingecko.com/api/v3'
const NETWORK = 'solana'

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

/** Same shape the app builds, so a snapshot diffed on the edge matches the app's. */
export async function fetchSnapshot(env: Env, address: string): Promise<TokenSnapshot> {
  const base = (env.COINGECKO_BASE ?? BASE).replace(/\/+$/, '')
  const headers = { accept: 'application/json', 'x-cg-pro-api-key': env.COINGECKO_API_KEY }
  const get = async (path: string) => {
    const response = await fetch(`${base}${path}`, { headers })
    if (!response.ok) {
      throw new Error(`CoinGecko ${response.status} for ${path}`)
    }
    return (await response.json()) as Record<string, any>
  }

  const [info, market, price, holders] = await Promise.all([
    get(`/onchain/networks/${NETWORK}/tokens/${address}/info`).catch(() => null),
    get(`/onchain/networks/${NETWORK}/tokens/${address}?include=top_pools`).catch(() => null),
    get(`/onchain/simple/networks/${NETWORK}/token_price/${address}`).catch(() => null),
    get(`/onchain/networks/${NETWORK}/tokens/${address}/top_holders`).catch(() => null),
  ])

  const attrs = info?.data?.attributes ?? {}
  const marketAttrs = market?.data?.attributes ?? {}
  const pools = (market?.included ?? []).filter((item: any) => item?.type === 'pool')
  const topPool = pools.reduce(
    (best: any, pool: any) => {
      const reserve = num(pool?.attributes?.reserve_in_usd)
      return reserve !== undefined && (!best || reserve > (num(best?.attributes?.reserve_in_usd) ?? 0)) ? pool : best
    },
    null as any,
  )

  const holderList: any[] = holders?.data?.attributes?.holders ?? []
  const top10 =
    num(holders?.data?.attributes?.top_10_holders_percentage) ??
    (holderList.length
      ? holderList.slice(0, 10).reduce((sum, h) => sum + (num(h?.percentage) ?? 0), 0) || undefined
      : undefined)

  return {
    address,
    change24h: num(marketAttrs?.price_change_percentage?.h24),
    developerHoldingPercentage: num(attrs?.developer_holding_percentage),
    fetchedAt: new Date().toISOString(),
    freezeAuthority: attrs?.freeze_authority ?? null,
    gtScore: num(attrs?.gt_score),
    gtVerified: attrs?.gt_verified,
    holders: num(attrs?.holders),
    liquidityUsd: num(marketAttrs?.total_reserve_in_usd) ?? num(topPool?.attributes?.reserve_in_usd),
    mintAuthority: attrs?.mint_authority ?? null,
    name: attrs?.name,
    priceUsd: num(price?.data?.attributes?.token_prices?.[address]) ?? num(marketAttrs?.price_usd),
    symbol: attrs?.symbol,
    top10HoldersPercentage: top10,
  }
}
