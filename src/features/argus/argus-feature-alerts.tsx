import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Text, View } from 'react-native'

import { $watchState, clearAlerts } from '@/features/argus/data-access/watch-store'
import { ArgusUiAlertRow } from '@/features/argus/ui/argus-ui-alert-row'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ShellUiPageHeader } from '@/features/shell/ui/shell-ui-page-header'

export function ArgusFeatureAlerts() {
  const { tintColor } = useTheme()
  const { alerts } = useStore($watchState)

  return (
    <ShellUiPage>
      <ShellUiPageHeader
        description="Every alert carries the two datapoints that fired it. No bare verdicts."
        icon={<Ionicons color={tintColor} name="notifications-outline" size={28} />}
        title="Alerts"
      />

      {alerts.length === 0 ? (
        <Card className="gap-2 p-5">
          <Card.Title className="text-lg font-bold">No alerts yet</Card.Title>
          <Card.Description className="leading-relaxed">
            When a watched token’s authorities change, the developer sells, holders leave or liquidity drains, it lands
            here — and as a push notification.
          </Card.Description>
        </Card>
      ) : (
        <>
          <View className="gap-2">
            {alerts.map((alert) => (
              <ArgusUiAlertRow alert={alert} key={alert.id} />
            ))}
          </View>
          <Button onPress={clearAlerts} variant="outline">
            <Text className="text-neutral-900 dark:text-white">Clear all</Text>
          </Button>
        </>
      )}
    </ShellUiPage>
  )
}
