import { z } from 'zod';

/** Phrasebook ids come from createId ("b_…"). Anything else in a deep link is rejected before it reaches the store. */
const phrasebookId = z.string().regex(/^[\w-]{1,64}$/);

/** /phrasebook/[id] */
export const phrasebookParams = z.object({ id: phrasebookId });

/** /phrasebook/new: without an id the form creates a phrasebook; with one it renames that phrasebook. */
export const phrasebookFormParams = z.object({ id: phrasebookId.optional() });
