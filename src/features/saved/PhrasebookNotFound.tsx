import { router } from 'expo-router';

import { BookOpen } from '@/components/icons';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { EmptyState } from '@/components/ui/States';

/** Leaves a phrasebook screen: back when there is somewhere to go back to, otherwise (a deep link) to Saved. */
export function backToSaved(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/saved');
}

/** Shown for a malformed or unknown phrasebook id (an old link, or a phrasebook deleted elsewhere). */
export function PhrasebookNotFound({ modal = false }: { modal?: boolean }) {
  return (
    <Screen header={<ScreenHeader left={modal ? 'close' : 'back'} onLeftPress={backToSaved} />}>
      <EmptyState
        icon={BookOpen}
        title="Phrasebook not found"
        message="It may have been deleted."
        action={{ label: modal ? 'Close' : 'Back to Saved', onPress: backToSaved }}
      />
    </Screen>
  );
}
