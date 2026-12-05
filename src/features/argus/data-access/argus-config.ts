const PRO_API_BASE = 'https://pro-api.coingecko.com/api/v3'

// Expo inlines EXPO_PUBLIC_* only as literal member access, so read them directly.
const proxyUrl = process.env.EXPO_PUBLIC_ARGUS_API_URL?.trim()
const directApiKey = process.env.EXPO_PUBLIC_COINGECKO_API_KEY?.trim()

export interface ArgusConfig {
  baseUrl: string
  /**
   * When present, requests go straight to CoinGecko with `x-cg-pro-api-key`.
   * Local development only — a key in the app is a leaked key.
   */
  directApiKey?: string
  isConfigured: boolean
  /** True when traffic goes through our own proxy/Worker (the recommended path). */
  usingProxy: boolean
}

export const argusConfig: ArgusConfig = proxyUrl
  ? { baseUrl: proxyUrl, isConfigured: true, usingProxy: true }
  : directApiKey
    ? { baseUrl: PRO_API_BASE, directApiKey, isConfigured: true, usingProxy: false }
    : { baseUrl: PRO_API_BASE, isConfigured: false, usingProxy: false }
