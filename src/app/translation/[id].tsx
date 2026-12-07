import { useLocalSearchParams } from 'expo-router';
import { z } from 'zod';

import { TranslationDetailScreen } from '@/features/translate/TranslationDetailScreen';

/** "current" (the Translate tab's result) or a history entry id; anything else shows "not found". */
const paramsSchema = z.object({ id: z.string().trim().min(1).max(64) });

export default function TranslationRoute() {
  const parsed = paramsSchema.safeParse(useLocalSearchParams());
  return <TranslationDetailScreen id={parsed.success ? parsed.data.id : null} />;
}
