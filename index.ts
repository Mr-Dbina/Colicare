import 'expo-router/entry';

import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTask } from '@/features/widget/widget';

registerWidgetTaskHandler(widgetTask);
