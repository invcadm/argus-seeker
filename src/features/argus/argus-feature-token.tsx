import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Text, View } from 'react-native'

import { useTokenSnapshot } from '@/features/argus/data-access/use-token-snapshot'
import { $watchState, removeWatchedToken } from '@/features/argus/data-access/watch-store'
import { ArgusAnchorWatch } from '@/features/argus/argus-anchor-watch'
import { ArgusUiAlertRow } from '@/features/argus/ui/argus-ui-alert-row'
import { ArgusUiSignal } from '@/features/argus/ui/argus-ui-signal'
import { formatCount, formatPct, formatUsd, relativeTime } from '@/features/argus/util/format'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiStatusAlert } from '@/features/wallet/ui/wallet-ui-status-alert'

const CANNOT_VERIFY = [
  'Whether liquidity is locked, or for how long.',
  'Whether the token is a honeypot (CoinGecko has no Solana honeypot check).',
  'The funding graph behind top holders (wallets funded from one source).',
  'The deployer’s history across other tokens.',
]

export function ArgusFeatureToken({ address }: { address: string }) {
  const { tintColor } = useTheme()
  const router = useRouter()
  const snapshot = useTokenSnapshot(address)
  const { alerts, watched } = useStore($watchState)
  const data = snapshot.data
  const tokenAlerts = alerts.filter((alert) => alert.address === address)
  const isWatched = watched.some((token) => token.address === address)

  return (
    <ShellUiPage>
      <Card className="gap-3 p-4">
        <View className="gap-1">
          <Card.Title className="text-2xl font-bold">
            {data?.name ?? 'Token'} {data?.symbol ? `(${data.symbol})` : ''}
          </Card.Title>
          <Card.Description>
            {data ? `checked ${relativeTime(data.fetchedAt)}` : 'loading…'}
          </Card.Description>
        </View>
        <View className="flex-row items-end justify-between">
          <Text className="text-2xl font-bold text-neutral-900 dark:text-white">{formatUsd(data?.priceUsd)}</Text>
          <Text
            className="text-base font-semibold"
            style={{ color: (data?.change24h ?? 0) >= 0 ? '#22C55E' : '#EF4444' }}
          >
            {formatPct(data?.change24h)}
          </Text>
        </View>
      </Card>

      {snapshot.isError ? (
        <WalletUiStatusAlert
          description="CoinGecko did not return data for this mint right now. The watch stays active and will retry."
          status="danger"
          title="No data returned"
        />
      ) : null}

      <Card className="p-4">
        <Card.Title className="mb-2 text-lg font-bold">What Argus verifies</Card.Title>
        <ArgusUiSignal
          label="GT Score"
          tone={(data?.gtScore ?? 0) >= 70 ? 'good' : (data?.gtScore ?? 0) >= 40 ? 'warn' : 'bad'}
          value={data?.gtScore !== undefined ? `${data.gtScore}` : '—'}
        />
        <ArgusUiSignal
          label="CoinGecko verified"
          tone={data?.gtVerified ? 'good' : 'warn'}
          value={data?.gtVerified ? 'verified' : 'not verified'}
        />
        <ArgusUiSignal
          hint="Checked every cycle — a change here fires a critical alert"
          label="Mint authority"
          tone={data?.mintAuthority ? 'bad' : 'good'}
          value={data?.mintAuthority ? 'live' : 'revoked'}
        />
        <ArgusUiSignal
          label="Freeze authority"
          tone={data?.freezeAuthority ? 'bad' : 'good'}
          value={data?.freezeAuthority ? 'live' : 'revoked'}
        />
        <ArgusUiSignal
          hint="Developer wallet share"
          label="Developer holding"
          value={data?.developerHoldingPercentage !== undefined ? `${data.developerHoldingPercentage}%` : '—'}
        />
        <ArgusUiSignal
          hint="Supply held by the top 10 wallets"
          label="Top-10 concentration"
          tone={(data?.top10HoldersPercentage ?? 0) > 60 ? 'bad' : (data?.top10HoldersPercentage ?? 0) > 35 ? 'warn' : 'good'}
          value={data?.top10HoldersPercentage !== undefined ? `${data.top10HoldersPercentage.toFixed(1)}%` : '—'}
        />
        <ArgusUiSignal label="Holders" value={formatCount(data?.holders)} />
        <ArgusUiSignal label="Liquidity (top pool)" value={formatUsd(data?.liquidityUsd)} />
        <ArgusUiSignal label="Market cap" value={formatUsd(data?.marketCapUsd)} />
      </Card>

      <Card className="p-4">
        <Card.Title className="mb-2 text-lg font-bold">What Argus can’t verify</Card.Title>
        <Card.Description className="mb-2 leading-relaxed">
          We show what we know and what we don’t. These are real gaps, not fine print.
        </Card.Description>
        <View className="gap-2">
          {CANNOT_VERIFY.map((item) => (
            <View className="flex-row items-start gap-2" key={item}>
              <Ionicons color={tintColor} name="close-circle-outline" size={16} />
              <Text className="flex-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{item}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card className="p-4">
        <Card.Title className="mb-2 text-lg font-bold">Alert history</Card.Title>
        {tokenAlerts.length === 0 ? (
          <Card.Description>No alerts yet. If the story changes, it shows up here and as a push.</Card.Description>
        ) : (
          <View className="gap-2">
            {tokenAlerts.map((alert) => (
              <ArgusUiAlertRow alert={alert} key={alert.id} linkToToken={false} />
            ))}
          </View>
        )}
      </Card>

      {isWatched ? <ArgusAnchorWatch address={address} /> : null}

      {isWatched ? (
        <Button
          onPress={() => {
            removeWatchedToken(address)
            router.back()
          }}
          variant="outline"
        >
          <Ionicons color={tintColor} name="trash-outline" size={18} />
          <Button.Label>Stop watching</Button.Label>
        </Button>
      ) : null}

      <Text className="text-xs text-neutral-400 dark:text-neutral-500">
        Market and onchain data by CoinGecko. Scores and alerts computed by Argus, not CoinGecko.
      </Text>
    </ShellUiPage>
  )
}
