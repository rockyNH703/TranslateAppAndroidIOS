import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';

import { showToast } from '@/components/ui/Toast';
import { haptic } from '@/platform/haptics';
import { useSaved, type SaveInput } from '@/store/saved';
import { logWarn } from '@/utils/log';

/** Shared by the Translate tab and the detail screen: each confirms with a toast, which is also announced. */

export async function copyText(text: string): Promise<void> {
  try {
    const copied = await Clipboard.setStringAsync(text);
    if (!copied) throw new Error('The clipboard did not accept the text');
    haptic('success');
    showToast('Copied');
  } catch (error) {
    logWarn('Copy failed', error);
    showToast('Could not copy');
  }
}

export async function shareText(message: string): Promise<void> {
  try {
    await Share.share({ message });
  } catch (error) {
    logWarn('Share sheet failed', error);
    showToast('Could not open sharing');
  }
}

/** Saves the phrase, or removes it when it is already saved. */
export function toggleSavedPhrase(input: SaveInput): void {
  const saved = useSaved.getState().toggle(input);
  haptic(saved ? 'success' : 'selection');
  showToast(saved ? 'Saved' : 'Removed from saved');
}
