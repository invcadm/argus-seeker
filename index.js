// index.js
import './polyfill'
import { registerWidgetTaskHandler } from 'react-native-android-widget'

import { widgetTaskHandler } from './src/features/argus/widget/widget-task-handler'

registerWidgetTaskHandler(widgetTaskHandler)

// Imported last, per Expo Router's custom entry point guide.
// eslint-disable-next-line import/first -- must evaluate after the widget handler is registered
import 'expo-router/entry'
