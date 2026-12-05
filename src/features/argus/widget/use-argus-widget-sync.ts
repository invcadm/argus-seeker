import { createElement, useEffect } from 'react'
import { Platform } from 'react-native'
import { requestWidgetUpdate } from 'react-native-android-widget'

import { $watchState } from '@/features/argus/data-access/watch-store'
import { ArgusWidget } from '@/features/argus/widget/argus-widget'

/** Pushes the current watch state to the home-screen widget whenever it changes. */
export function useArgusWidgetSync() {
  useEffect(() => {
    if (Platform.OS !== 'android') {
      return
    }

    const refresh = () => {
      void requestWidgetUpdate({
        renderWidget: () => createElement(ArgusWidget),
        widgetName: 'ArgusWidget',
      }).catch(() => undefined)
    }

    refresh()
    return $watchState.subscribe(refresh)
  }, [])
}
