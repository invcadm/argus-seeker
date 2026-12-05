import { argusConfig } from '@/features/argus/data-access/argus-config'

type QueryValue = string | number | boolean | undefined | null

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'CoinGeckoError'
  }
}

function buildUrl(path: string, query?: Record<string, QueryValue>) {
  const base = argusConfig.baseUrl.replace(/\/+$/, '')
  const suffix = path.startsWith('/') ? path : `/${path}`
  const params = new URLSearchParams()

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) {
        continue
      }
      params.set(key, String(value))
    }
  }

  const qs = params.toString()
  return `${base}${suffix}${qs ? `?${qs}` : ''}`
}

/**
 * GET JSON from CoinGecko (or our proxy). Never logs or returns the API key.
 * Throws CoinGeckoError with a status on non-2xx so callers can show a sane message.
 */
export async function coingeckoGet<T>(path: string, query?: Record<string, QueryValue>): Promise<T> {
  if (!argusConfig.isConfigured) {
    throw new CoinGeckoError(
      'CoinGecko access is not configured. Set EXPO_PUBLIC_ARGUS_API_URL (recommended) or EXPO_PUBLIC_COINGECKO_API_KEY for local dev.',
    )
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (argusConfig.directApiKey) {
    headers['x-cg-pro-api-key'] = argusConfig.directApiKey
  }

  const response = await fetch(buildUrl(path, query), { headers })

  if (!response.ok) {
    const body = await response.text().catch(() => '')
    const trimmed = body.trim().slice(0, 200)
    throw new CoinGeckoError(
      `CoinGecko request failed (${response.status})${trimmed ? `: ${trimmed}` : ''}`,
      response.status,
    )
  }

  return (await response.json()) as T
}
