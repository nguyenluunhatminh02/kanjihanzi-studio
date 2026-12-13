/**
 * Language response DTO (PRD sections 18.3, 19.2 languages).
 * TODO(shared): promote to @kanjihanzi/shared/api/learning when the shared
 * contract gains a language entry point.
 */
import type { LanguageCode } from '@kanjihanzi/shared';

export interface LanguageDto {
  /** Language UUID. */
  id: string;
  /** Language code: "ja" or "zh" (PRD 19.2). */
  code: LanguageCode;
  /** Display name, e.g. "Japanese". */
  name: string;
}
