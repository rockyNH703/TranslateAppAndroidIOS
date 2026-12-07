import { useLocalSearchParams } from 'expo-router';

import { phrasebookParams } from '@/features/saved/params';
import { PhrasebookNotFound } from '@/features/saved/PhrasebookNotFound';
import { PhrasebookScreen } from '@/features/saved/PhrasebookScreen';

export default function PhrasebookRoute() {
  const parsed = phrasebookParams.safeParse(useLocalSearchParams());
  if (!parsed.success) return <PhrasebookNotFound />;
  return <PhrasebookScreen id={parsed.data.id} />;
}
