import type { WidgetTaskHandlerProps } from 'react-native-android-widget'

import { ArgusWidget } from '@/features/argus/widget/argus-widget'

const nameToWidget = {
  ArgusWidget,
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const Widget = nameToWidget[props.widgetInfo.widgetName as keyof typeof nameToWidget]

  if (!Widget) {
    return
  }

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_RESIZED':
    case 'WIDGET_UPDATE':
      props.renderWidget(<Widget />)
      break
    default:
      break
  }
}
