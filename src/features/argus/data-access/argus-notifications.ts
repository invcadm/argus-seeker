import * as Notifications from 'expo-notifications'

import type { ArgusAlert } from '@/features/argus/data-access/alert-engine'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

/** Ask once for notification permission. Safe to call repeatedly. */
export async function ensureNotificationPermission() {
  try {
    const current = await Notifications.getPermissionsAsync()
    if (current.granted) {
      return true
    }
    const requested = await Notifications.requestPermissionsAsync()
    return requested.granted
  } catch {
    return false
  }
}

/** Fire an immediate local notification for each fresh alert (capped to avoid a burst). */
export async function notifyAlerts(alerts: ArgusAlert[]) {
  const top = alerts.slice(0, 3)
  for (const alert of top) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          body: alert.message,
          data: { address: alert.address, rule: alert.rule },
          title: `${alert.symbol ?? 'Watched token'} · ${alert.title}`,
        },
        trigger: null,
      })
    } catch {
      // Notifications are best-effort; the Alerts feed is the source of truth.
    }
  }
}
