import type { PropsWithChildren } from 'react'
import { useCallback, useEffect } from 'react'

import type { ArgusAlert } from '@/features/argus/data-access/alert-engine'
import { ensureNotificationPermission, notifyAlerts } from '@/features/argus/data-access/argus-notifications'
import { useArgusWatcher } from '@/features/argus/data-access/use-argus-watcher'
import { useArgusWidgetSync } from '@/features/argus/widget/use-argus-widget-sync'

/** Runs the on-device vigil while the app is open. Must sit inside QueryClientProvider. */
export function ArgusWatchProvider({ children }: PropsWithChildren) {
  const onAlerts = useCallback((alerts: ArgusAlert[]) => {
    void notifyAlerts(alerts)
  }, [])

  useArgusWatcher({ onAlerts })
  useArgusWidgetSync()

  useEffect(() => {
    void ensureNotificationPermission()
  }, [])

  return <>{children}</>
}
