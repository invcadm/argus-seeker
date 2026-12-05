import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiHeaderTitle } from '@/features/shell/ui/shell-ui-page-header'

export default function ArgusLayout() {
  const { foregroundColor, navigationHeaderOptions, tintColor } = useTheme()

  return (
    <Stack screenOptions={{ gestureEnabled: true, ...navigationHeaderOptions }}>
      <Stack.Screen
        name="index"
        options={{
          headerTitle: () => (
            <ShellUiHeaderTitle
              foregroundColor={foregroundColor}
              icon="eye-outline"
              tintColor={tintColor}
              title="Watch"
            />
          ),
          title: 'Watch',
        }}
      />
      <Stack.Screen name="add" options={{ title: 'Add a token' }} />
      <Stack.Screen name="alerts" options={{ title: 'Alerts' }} />
      <Stack.Screen name="settings" options={{ title: 'Vigil settings' }} />
      <Stack.Screen name="token/[address]" options={{ title: 'Token' }} />
    </Stack>
  )
}
