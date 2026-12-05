import Ionicons from '@expo/vector-icons/Ionicons'
import { Link } from 'expo-router'
import type { ComponentProps } from 'react'
import { Pressable, Text, View } from 'react-native'

import type { ArgusAlert, AlertSeverity } from '@/features/argus/data-access/alert-engine'
import { relativeTime } from '@/features/argus/util/format'
import { useTheme } from '@/features/shell/data-access/use-theme'

const SEVERITY_CHIP: Record<AlertSeverity, 'default' | 'warning' | 'danger'> = {
  critical: 'danger',
  info: 'default',
  warn: 'warning',
}

const SEVERITY_ICON: Record<AlertSeverity, ComponentProps<typeof Ionicons>['name']> = {
  critical: 'alert-circle-outline',
  info: 'information-circle-outline',
  warn: 'warning-outline',
}

function deltaText(alert: ArgusAlert) {
  if (alert.previous === undefined || alert.current === undefined) {
    return null
  }
  return `${String(alert.previous)} → ${String(alert.current)}`
}

export function ArgusUiAlertRow({ alert, linkToToken = true }: { alert: ArgusAlert; linkToToken?: boolean }) {
  const { tintColor } = useTheme()
  const delta = deltaText(alert)

  const body = (
    <View className="gap-1 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
      <View className="flex-row items-center gap-2">
        <Ionicons
          color={alert.severity === 'info' ? tintColor : SEVERITY_CHIP[alert.severity] === 'danger' ? '#EF4444' : '#F59E0B'}
          name={SEVERITY_ICON[alert.severity]}
          size={18}
        />
        <Text className="flex-1 text-base font-semibold text-neutral-900 dark:text-white">
          {alert.symbol ? `${alert.symbol} · ` : ''}
          {alert.title}
        </Text>
        <Text className="text-xs text-neutral-400">{relativeTime(alert.createdAt)}</Text>
      </View>
      <Text className="text-sm text-neutral-600 dark:text-neutral-300">{alert.message}</Text>
      {delta ? <Text className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Δ {delta}</Text> : null}
    </View>
  )

  if (!linkToToken) {
    return body
  }

  return (
    <Link asChild href={{ pathname: '/argus/token/[address]', params: { address: alert.address } }}>
      <Pressable accessibilityRole="button">{body}</Pressable>
    </Link>
  )
}
