import { useLocalSearchParams } from 'expo-router';

import { phrasebookFormParams } from '@/features/saved/params';
import { PhrasebookFormScreen } from '@/features/saved/PhrasebookFormScreen';
import { PhrasebookNotFound } from '@/features/saved/PhrasebookNotFound';

/** Modal form. Optional `id`: rename that phrasebook instead of creating one. */
export default function NewPhrasebookRoute() {
  const parsed = phrasebookFormParams.safeParse(useLocalSearchParams());
  if (!parsed.success) return <PhrasebookNotFound modal />;
  return <PhrasebookFormScreen id={parsed.data.id ?? null} />;
}
