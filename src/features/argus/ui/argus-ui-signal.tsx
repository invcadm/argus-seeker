import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { Text, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'

export type SignalTone = 'neutral' | 'good' | 'warn' | 'bad'

const TONE_DARK = '#F87171'
const TONE_GOOD = '#22C55E'
const TONE_WARN = '#F59E0B'

function toneColor(tone: SignalTone, tintColor: string) {
  switch (tone) {
    case 'good':
      return TONE_GOOD
    case 'warn':
      return TONE_WARN
    case 'bad':
      return TONE_DARK
    default:
      return tintColor
  }
}

export function ArgusUiSignal({
  hint,
  icon,
  label,
  tone = 'neutral',
  value,
}: {
  hint?: string
  icon?: ComponentProps<typeof Ionicons>['name']
  label: string
  tone?: SignalTone
  value: string
}) {
  const { tintColor, mutedColor } = useTheme()

  return (
    <View className="flex-row items-start gap-3 py-2">
      {icon ? <Ionicons color={toneColor(tone, tintColor)} name={icon} size={18} /> : null}
      <View className="flex-1 gap-0.5">
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">{label}</Text>
        {hint ? <Text className="text-xs text-neutral-400 dark:text-neutral-500">{hint}</Text> : null}
      </View>
      <Text
        className="max-w-[55%] text-right text-sm font-semibold"
        style={{ color: tone === 'neutral' ? mutedColor : toneColor(tone, tintColor) }}
      >
        {value}
      </Text>
    </View>
  )
}
