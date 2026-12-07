import type { LanguageCode } from '@/services/api/types';

export interface LanguageRoles {
  speak: LanguageCode[];
  learn: LanguageCode[];
}

/**
 * Splits settings.myLanguages back into spoken and learning languages. Onboarding stores them as one list (spoken
 * first) and points the target at the first learning language, so the target marks where learning starts.
 * shortcut: inferred from the current target; store the split in settings once the target often leaves that list.
 */
export function splitMyLanguages(myLanguages: readonly LanguageCode[], target: LanguageCode): LanguageRoles {
  const index = myLanguages.indexOf(target);
  const at = index > 0 ? index : Math.min(1, myLanguages.length);
  return { speak: myLanguages.slice(0, at), learn: myLanguages.slice(at) };
}
