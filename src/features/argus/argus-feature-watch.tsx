import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { Link } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import type { ArgusAlert } from '@/features/argus/data-access/alert-engine'
import { $watchState } from '@/features/argus/data-access/watch-store'
import { ArgusUiConfigAlert } from '@/features/argus/ui/argus-ui-config-alert'
import { ArgusUiSeekerBadge } from '@/features/argus/ui/argus-ui-seeker-badge'
import { formatPct, formatUsd, relativeTime, shortenAddress } from '@/features/argus/util/format'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiPageHeader } from '@/features/shell/ui/shell-ui-page-header'

const DAY_MS = 24 * 60 * 60 * 1000

function healthOf(alerts: ArgusAlert[]) {
  const recent = alerts.filter((alert) => Date.now() - new Date(alert.createdAt).getTime() < DAY_MS)
  if (recent.some((alert) => alert.severity === 'critical')) {
    return { color: '#EF4444', label: 'flagged' }
  }
  if (recent.some((alert) => alert.severity === 'warn')) {
    return { color: '#F59E0B', label: 'watch' }
  }
  return { color: '#22C55E', label: 'quiet' }
}

export function ArgusFeatureWatch() {
  const { tintColor, mutedColor } = useTheme()
  const { alerts, snapshots, watched } = useStore($watchState)

  return (
    <ShellUiPage>
      <View className="flex-row items-start gap-3">
        <View className="flex-1">
          <ShellUiPageHeader
            description="Argus watches the tokens you hold and pushes the moment the story changes."
            icon={<Ionicons color={tintColor} name="eye-outline" size={28} />}
            title="Watch"
          />
        </View>
        <Link asChild href="/argus/settings">
          <Pressable accessibilityLabel="Vigil settings" accessibilityRole="button" hitSlop={8}>
            <Ionicons color={mutedColor} name="options-outline" size={22} />
          </Pressable>
        </Link>
      </View>

      <ArgusUiSeekerBadge />

      <ArgusUiConfigAlert />

      <View className="flex-row gap-3">
        <Link asChild href="/argus/add">
          <Button className="flex-1">
            <Ionicons color="#FFFFFF" name="scan-outline" size={18} />
            <Button.Label>Add a token</Button.Label>
          </Button>
        </Link>
        <Link asChild href="/argus/alerts">
          <Button className="flex-1" variant="outline">
            <Ionicons color={tintColor} name="notifications-outline" size={18} />
            <Button.Label>Alerts{alerts.length ? ` (${alerts.length})` : ''}</Button.Label>
          </Button>
        </Link>
      </View>

      {watched.length === 0 ? (
        <Card className="gap-2 p-5">
          <Card.Title className="text-lg font-bold">Nothing watched yet</Card.Title>
          <Card.Description className="leading-relaxed">
            Scan a QR or paste a mint to start the vigil. Argus proves which contract it really is, then keeps checking
            it after you buy — because nothing else does.
          </Card.Description>
        </Card>
      ) : (
        <View className="gap-3">
          {watched.map((token) => {
            const snapshot = snapshots[token.address]
            const health = healthOf(alerts.filter((alert) => alert.address === token.address))
            const change = snapshot?.change24h

            return (
              <Link
                asChild
                href={{ pathname: '/argus/token/[address]', params: { address: token.address } }}
                key={token.address}
              >
                <Pressable accessibilityRole="button">
                  <Card className="p-4">
                    <View className="flex-row items-center gap-3">
                      <View className="size-2.5 rounded-full" style={{ backgroundColor: health.color }} />
                      <View className="flex-1 gap-0.5">
                        <Text className="text-base font-bold text-neutral-900 dark:text-white">
                          {snapshot?.symbol ?? token.symbol ?? shortenAddress(token.address)}
                        </Text>
                        <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                          {snapshot?.name ?? 'Resolving…'} · checked{' '}
                          {snapshot ? relativeTime(snapshot.fetchedAt) : 'pending'}
                        </Text>
                      </View>
                      <View className="items-end gap-0.5">
                        <Text className="text-base font-semibold text-neutral-900 dark:text-white">
                          {formatUsd(snapshot?.priceUsd)}
                        </Text>
                        <Text
                          className="text-xs font-medium"
                          style={{ color: change === undefined ? mutedColor : change >= 0 ? '#22C55E' : '#EF4444' }}
                        >
                          {formatPct(change)}
                        </Text>
                      </View>
                    </View>
                  </Card>
                </Pressable>
              </Link>
            )
          })}
        </View>
      )}
    </ShellUiPage>
  )
}
