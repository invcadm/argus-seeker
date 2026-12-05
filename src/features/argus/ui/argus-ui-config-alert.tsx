import { argusConfig } from '@/features/argus/data-access/argus-config'
import { WalletUiStatusAlert } from '@/features/wallet/ui/wallet-ui-status-alert'

export function ArgusUiConfigAlert() {
  if (argusConfig.isConfigured) {
    return null
  }

  return (
    <WalletUiStatusAlert
      description="Set EXPO_PUBLIC_ARGUS_API_URL to your proxy (recommended) so Argus can read CoinGecko data. See .env.example."
      status="danger"
      title="CoinGecko not configured"
    />
  )
}
