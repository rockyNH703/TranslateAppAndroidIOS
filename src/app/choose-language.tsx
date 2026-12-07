import { useLocalSearchParams } from 'expo-router';
import { z } from 'zod';

import { ChooseLanguageScreen } from '@/features/languages/ChooseLanguageScreen';

/** Links can carry anything: a missing or unknown side opens the target language. */
const paramsSchema = z.object({ side: z.enum(['source', 'target']).catch('target') });

export default function ChooseLanguageRoute() {
  const { side } = paramsSchema.parse(useLocalSearchParams());
  return <ChooseLanguageScreen initialSide={side} />;
}
