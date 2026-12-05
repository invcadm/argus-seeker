'use no memo'

import { FlexWidget, TextWidget } from 'react-native-android-widget'

import { $watchState } from '@/features/argus/data-access/watch-store'

/**
 * Home-screen widget: watch health + the latest alert. Reads the same store the
 * app writes. Widget components must not use hooks.
 */
export function ArgusWidget() {
  const { alerts, watched } = $watchState.get()
  const critical = alerts.filter((alert) => alert.severity === 'critical').length
  const latest = alerts[0]
  const watchCount = watched.length

  const headline = latest
    ? `${latest.symbol ?? 'Token'} · ${latest.title}`
    : watchCount > 0
      ? 'All quiet'
      : 'Nothing watched'
  const detail = latest
    ? latest.message
    : watchCount > 0
      ? `${watchCount} token${watchCount === 1 ? '' : 's'} watched`
      : 'Open Argus to add a token'

  return (
    <FlexWidget
      accessibilityLabel={`Argus: ${headline}`}
      clickAction="OPEN_APP"
      style={{
        backgroundColor: '#0B0B0F',
        borderRadius: 24,
        flexDirection: 'column',
        height: 'match_parent',
        justifyContent: 'space-between',
        padding: 16,
        width: 'match_parent',
      }}
    >
      <TextWidget text="● ARGUS" style={{ color: '#9AA0A6', fontSize: 12 }} />
      <TextWidget text={headline} style={{ color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' }} />
      <TextWidget text={`${critical} critical · ${detail}`} style={{ color: '#B7B7BE', fontSize: 12 }} />
    </FlexWidget>
  )
}
