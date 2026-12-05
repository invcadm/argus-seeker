import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import {
  $argusSettings,
  POLL_OPTIONS,
  SENSITIVITY_OPTIONS,
  setPollMs,
  setSensitivity,
} from '@/features/argus/data-access/argus-settings'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiPageHeader } from '@/features/shell/ui/shell-ui-page-header'

function OptionRow({
  description,
  label,
  onPress,
  selected,
}: {
  description?: string
  label: string
  onPress: () => void
  selected: boolean
}) {
  const { tintColor } = useTheme()

  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <View className="flex-row items-center gap-3 py-2">
        <Ionicons
          color={selected ? tintColor : 'transparent'}
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={20}
        />
        <View className="flex-1">
          <Text className="text-base font-medium text-neutral-900 dark:text-white">{label}</Text>
          {description ? (
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{description}</Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

export function ArgusFeatureSettings() {
  const { tintColor } = useTheme()
  const settings = useStore($argusSettings)

  return (
    <ShellUiPage>
      <ShellUiPageHeader
        description="How often Argus checks your tokens, and how easily an alert fires."
        icon={<Ionicons color={tintColor} name="options-outline" size={28} />}
        title="Vigil settings"
      />

      <Card className="p-4">
        <Card.Title className="mb-2 text-lg font-bold">Check cadence</Card.Title>
        <Card.Description className="mb-2 leading-relaxed">
          How often each watched token is re-fetched while the app is open and (off-device) by the Worker.
        </Card.Description>
        {POLL_OPTIONS.map((option) => (
          <OptionRow
            key={option.value}
            label={option.label}
            onPress={() => setPollMs(option.value)}
            selected={settings.pollMs === option.value}
          />
        ))}
      </Card>

      <Card className="p-4">
        <Card.Title className="mb-2 text-lg font-bold">Alert sensitivity</Card.Title>
        <Card.Description className="mb-2 leading-relaxed">
          Lower sensitivity means only large moves fire. Higher means more alerts, more noise.
        </Card.Description>
        {SENSITIVITY_OPTIONS.map((option) => (
          <OptionRow
            key={option.value}
            description={option.description}
            label={option.label}
            onPress={() => setSensitivity(option.value)}
            selected={settings.sensitivity === option.value}
          />
        ))}
      </Card>

      <Text className="text-xs text-neutral-400 dark:text-neutral-500">
        Sensitivity tunes Argus’s own thresholds. CoinGecko data is untouched.
      </Text>
    </ShellUiPage>
  )
}
