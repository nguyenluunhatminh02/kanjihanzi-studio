/**
 * Language and script variant selector for sentence practice.
 */

'use client';

import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { SentencePracticeLanguage, SentencePracticeScriptVariant } from '../types';

interface LanguageSelectorProps {
  language: SentencePracticeLanguage;
  scriptVariant: SentencePracticeScriptVariant;
  onLanguageChange: (language: SentencePracticeLanguage) => void;
  onScriptVariantChange: (variant: SentencePracticeScriptVariant) => void;
  disabled?: boolean;
}

const LANGUAGE_OPTIONS: { value: SentencePracticeLanguage; label: string }[] = [
  { value: 'ja', label: 'Japanese' },
  { value: 'zh', label: 'Chinese' },
];

const SCRIPT_VARIANT_OPTIONS: {
  value: SentencePracticeScriptVariant;
  label: string;
  languages: SentencePracticeLanguage[];
}[] = [
  { value: 'JAPANESE_KANJI', label: 'Japanese Kanji', languages: ['ja'] },
  { value: 'CHINESE_SIMPLIFIED', label: 'Simplified Chinese', languages: ['zh'] },
  { value: 'CHINESE_TRADITIONAL', label: 'Traditional Chinese', languages: ['zh'] },
];

export function LanguageSelector({
  language,
  scriptVariant,
  onLanguageChange,
  onScriptVariantChange,
  disabled = false,
}: LanguageSelectorProps) {
  // Filter script variants based on selected language
  const availableVariants = SCRIPT_VARIANT_OPTIONS.filter((opt) =>
    opt.languages.includes(language),
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="language-select">Language</Label>
        <Select
          value={language}
          onValueChange={(value) => onLanguageChange(value as SentencePracticeLanguage)}
          disabled={disabled}
        >
          <SelectTrigger id="language-select">
            <SelectValue placeholder="Select language" />
          </SelectTrigger>
          <SelectContent>
            {LANGUAGE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="script-variant-select">Script Variant</Label>
        <Select
          value={scriptVariant}
          onValueChange={(value) => onScriptVariantChange(value as SentencePracticeScriptVariant)}
          disabled={disabled}
        >
          <SelectTrigger id="script-variant-select">
            <SelectValue placeholder="Select script variant" />
          </SelectTrigger>
          <SelectContent>
            {availableVariants.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
