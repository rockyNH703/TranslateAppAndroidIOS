import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { logWarn } from '@/utils/log';

export type HapticKind = 'selection' | 'light' | 'success' | 'warning';

/** Small, purposeful feedback on commits (toggle, save, record). The OS honours the user's system setting. */
export function haptic(kind: HapticKind = 'light'): void {
  if (Platform.OS === 'web') return;
  let run: Promise<void>;
  switch (kind) {
    case 'selection':
      run = Haptics.selectionAsync();
      break;
    case 'success':
      run = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      break;
    case 'warning':
      run = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      break;
    default:
      run = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
  run.catch((error: unknown) => logWarn('Haptic feedback failed', error));
}
