'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type {
  AdminCharacterDetail,
  ContentStatus,
  LanguageCode,
  ReadingType,
  ScriptVariant,
} from '@kanjihanzi/shared';
import {
  createCharacterFormSchema,
  type CharacterMeaningInput,
  type CharacterReadingInput,
  type CurriculumMappingInput,
} from '@kanjihanzi/shared';
import { useCreateCharacter, useUpdateCharacter } from '@/lib/api/hooks/useAdmin';
import { useTracks } from '@/lib/api/hooks/useLearning';
import { useLevels } from '@/lib/api/hooks/useLearning';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@/components/ui';
import {
  extractFieldErrors,
  flattenZodErrors,
  FormErrorBanner,
  FormField,
  FormSuccessBanner,
} from '@/features/admin/forms';
import {
  LANGUAGE_LABELS,
  READING_TYPE_LABELS,
  SCRIPT_VARIANT_LABELS,
  defaultScriptForLanguage,
  glyphToUnicodeSequence,
  readingTypesForLanguage,
} from '@/features/admin/labels';

/** Form state for the character editor (before Zod coercion). */
export interface CharacterFormState {
  glyph: string;
  unicodeSequence: string;
  languageCode: LanguageCode;
  scriptVariant: ScriptVariant;
  strokeCount: string;
  meaningSummary: string;
  radical: string;
  writingStandard: string;
  status: ContentStatus;
  readings: CharacterReadingInput[];
  meanings: CharacterMeaningInput[];
  curriculumMappings: CurriculumMappingInput[];
  /** Raw JSON textarea for example sentences (validated by Zod on submit). */
  sentencesJson: string;
}

const EMPTY_READING: CharacterReadingInput = {
  type: 'ONYOMI',
  value: '',
  notes: '',
};

const EMPTY_MEANING: CharacterMeaningInput = {
  meaning: '',
  language: 'en',
};

function createEmptyState(): CharacterFormState {
  return {
    glyph: '',
    unicodeSequence: '',
    languageCode: 'ja',
    scriptVariant: 'JAPANESE_KANJI',
    strokeCount: '',
    meaningSummary: '',
    radical: '',
    writingStandard: '',
    status: 'DRAFT',
    readings: [{ ...EMPTY_READING }],
    meanings: [{ ...EMPTY_MEANING }],
    curriculumMappings: [],
    sentencesJson: '',
  };
}

function stateFromDetail(detail: AdminCharacterDetail): CharacterFormState {
  return {
    glyph: detail.glyph,
    unicodeSequence: detail.unicodeSequence,
    languageCode: detail.languageCode,
    scriptVariant: detail.scriptVariant,
    strokeCount: String(detail.strokeCount),
    meaningSummary: detail.meaningSummary ?? '',
    radical: detail.radical ?? '',
    writingStandard: detail.writingStandard ?? '',
    status: detail.status,
    readings:
      detail.readings.length > 0
        ? detail.readings.map((r) => ({
            type: r.type,
            value: r.value,
            notes: r.notes ?? '',
          }))
        : [{ ...EMPTY_READING, type: detail.languageCode === 'ja' ? 'ONYOMI' : 'PINYIN' }],
    meanings:
      detail.meanings.length > 0
        ? detail.meanings.map((m) => ({
            meaning: m.meaning,
            language: m.language,
          }))
        : [{ ...EMPTY_MEANING }],
    curriculumMappings: detail.curriculumMappings.map((c) => ({
      trackId: c.trackId,
      levelId: c.levelId,
      curriculumVersion: c.curriculumVersion,
      classification: c.classification,
    })),
    sentencesJson:
      detail.sentences && detail.sentences.length > 0
        ? JSON.stringify(detail.sentences, null, 2)
        : '',
  };
}

interface CharacterFormProps {
  /** When present the form edits this character; otherwise it creates one. */
  detail?: AdminCharacterDetail;
}

/**
 * Character create/edit form (FR-045, PRD 29.1).
 * Zod validates client-side; API field errors map back onto inputs.
 */
export function CharacterForm({ detail }: CharacterFormProps) {
  const router = useRouter();
  const isEdit = detail != null;

  const [values, setValues] = useState<CharacterFormState>(() =>
    detail ? stateFromDetail(detail) : createEmptyState(),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(undefined);

  const createMutation = useCreateCharacter();
  const updateMutation = useUpdateCharacter(detail?.id ?? '');
  const mutation = isEdit ? updateMutation : createMutation;

  const { data: tracks } = useTracks();

  // Reset local state when a different detail arrives (route change).
  useEffect(() => {
    if (detail) {
      setValues(stateFromDetail(detail));
      setFieldErrors({});
      setFormError(undefined);
      setSuccessMessage(undefined);
    }
  }, [detail]);

  const readingTypes = useMemo(
    () => readingTypesForLanguage(values.languageCode),
    [values.languageCode],
  );

  function patch<K extends keyof CharacterFormState>(key: K, value: CharacterFormState[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSuccessMessage(undefined);
  }

  function patchNestedError(path: string) {
    setFieldErrors((prev) => {
      if (!(path in prev)) return prev;
      const next = { ...prev };
      delete next[path];
      return next;
    });
  }

  function handleLanguageChange(languageCode: LanguageCode) {
    setValues((prev) => ({
      ...prev,
      languageCode,
      scriptVariant: defaultScriptForLanguage(languageCode),
      readings: prev.readings.map((r) => ({
        ...r,
        type:
          languageCode === 'ja'
            ? r.type === 'PINYIN' || r.type === 'ZHUYIN'
              ? 'ONYOMI'
              : r.type
            : r.type === 'ONYOMI' || r.type === 'KUNYOMI'
              ? 'PINYIN'
              : r.type,
      })),
    }));
    setFieldErrors({});
    setSuccessMessage(undefined);
  }

  function updateReading(index: number, patchRow: Partial<CharacterReadingInput>) {
    setValues((prev) => ({
      ...prev,
      readings: prev.readings.map((r, i) => (i === index ? { ...r, ...patchRow } : r)),
    }));
    patchNestedError(`readings.${index}.value`);
    patchNestedError(`readings.${index}.type`);
    setSuccessMessage(undefined);
  }

  function addReading() {
    setValues((prev) => ({
      ...prev,
      readings: [
        ...prev.readings,
        {
          ...EMPTY_READING,
          type: prev.languageCode === 'ja' ? 'ONYOMI' : 'PINYIN',
        },
      ],
    }));
  }

  function removeReading(index: number) {
    setValues((prev) => ({
      ...prev,
      readings: prev.readings.filter((_, i) => i !== index),
    }));
    setFieldErrors({});
  }

  function updateMeaning(index: number, patchRow: Partial<CharacterMeaningInput>) {
    setValues((prev) => ({
      ...prev,
      meanings: prev.meanings.map((m, i) => (i === index ? { ...m, ...patchRow } : m)),
    }));
    patchNestedError(`meanings.${index}.meaning`);
    patchNestedError(`meanings.${index}.language`);
    setSuccessMessage(undefined);
  }

  function addMeaning() {
    setValues((prev) => ({
      ...prev,
      meanings: [...prev.meanings, { ...EMPTY_MEANING }],
    }));
  }

  function removeMeaning(index: number) {
    setValues((prev) => ({
      ...prev,
      meanings: prev.meanings.filter((_, i) => i !== index),
    }));
    setFieldErrors({});
  }

  function updateMapping(index: number, patchRow: Partial<CurriculumMappingInput>) {
    setValues((prev) => ({
      ...prev,
      curriculumMappings: prev.curriculumMappings.map((c, i) =>
        i === index ? { ...c, ...patchRow } : c,
      ),
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        if (key.startsWith(`curriculumMappings.${index}.`)) {
          delete next[key];
        }
      }
      return next;
    });
    setSuccessMessage(undefined);
  }

  function addMapping() {
    setValues((prev) => ({
      ...prev,
      curriculumMappings: [
        ...prev.curriculumMappings,
        {
          trackId: '',
          levelId: '',
          curriculumVersion: '',
          classification: '',
        },
      ],
    }));
  }

  function removeMapping(index: number) {
    setValues((prev) => ({
      ...prev,
      curriculumMappings: prev.curriculumMappings.filter((_, i) => i !== index),
    }));
    setFieldErrors({});
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(undefined);
    setSuccessMessage(undefined);

    const parsed = createCharacterFormSchema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(flattenZodErrors(parsed.error.issues));
      return;
    }

    const payload = {
      glyph: parsed.data.glyph,
      unicodeSequence: parsed.data.unicodeSequence,
      languageCode: parsed.data.languageCode,
      scriptVariant: parsed.data.scriptVariant,
      strokeCount: parsed.data.strokeCount,
      meaningSummary: parsed.data.meaningSummary || undefined,
      radical: parsed.data.radical || undefined,
      writingStandard: parsed.data.writingStandard || undefined,
      status: parsed.data.status,
      readings: parsed.data.readings.map((r, index) => ({
        type: r.type,
        value: r.value,
        sortOrder: index,
        notes: r.notes || undefined,
      })),
      meanings: parsed.data.meanings.map((m, index) => ({
        meaning: m.meaning,
        language: m.language,
        sortOrder: index,
      })),
      curriculumMappings: parsed.data.curriculumMappings,
      // Parsed by characterSentencesJsonSchema: [] when the textarea is blank.
      sentences: parsed.data.sentencesJson,
    };

    try {
      if (isEdit && detail) {
        await updateMutation.mutateAsync(payload);
        setSuccessMessage('Character updated successfully.');
      } else {
        const result = await createMutation.mutateAsync(payload);
        const createdId = result.data?.id;
        if (createdId) {
          router.push(`/admin/characters/${createdId}`);
          return;
        }
        setSuccessMessage('Character created successfully.');
        setValues(createEmptyState());
      }
    } catch (error) {
      const errors = extractFieldErrors(error);
      const { _: formLevel, ...rest } = errors;
      if (Object.keys(rest).length > 0) {
        setFieldErrors(rest);
      }
      setFormError(formLevel ?? 'Failed to save character.');
    }
  }

  const submitting = mutation.isPending;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <FormErrorBanner message={formError} />
      <FormSuccessBanner message={successMessage} />

      {/* Identity */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Identity</CardTitle>
          <CardDescription>
            Glyph, Unicode sequence, language and script variant define the character record
            (FR-008–FR-013).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Glyph"
            htmlFor="glyph"
            required
            error={fieldErrors.glyph}
            hint="The displayed character, e.g. 日"
          >
            <Input
              id="glyph"
              value={values.glyph}
              onChange={(e) => patch('glyph', e.target.value)}
              aria-invalid={!!fieldErrors.glyph}
              aria-describedby={fieldErrors.glyph ? 'glyph-error' : undefined}
              maxLength={16}
              autoComplete="off"
            />
          </FormField>

          <FormField
            label="Unicode sequence"
            htmlFor="unicodeSequence"
            required
            error={fieldErrors.unicodeSequence}
            hint="Code points like U+65E5"
          >
            <div className="flex gap-2">
              <Input
                id="unicodeSequence"
                value={values.unicodeSequence}
                onChange={(e) => patch('unicodeSequence', e.target.value)}
                aria-invalid={!!fieldErrors.unicodeSequence}
                aria-describedby={fieldErrors.unicodeSequence ? 'unicodeSequence-error' : undefined}
                maxLength={255}
                autoComplete="off"
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => patch('unicodeSequence', glyphToUnicodeSequence(values.glyph))}
                disabled={!values.glyph}
              >
                From glyph
              </Button>
            </div>
          </FormField>

          <FormField
            label="Language"
            htmlFor="languageCode"
            required
            error={fieldErrors.languageCode}
          >
            <Select
              value={values.languageCode}
              onValueChange={(v) => handleLanguageChange(v as LanguageCode)}
            >
              <SelectTrigger id="languageCode" aria-invalid={!!fieldErrors.languageCode}>
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
                  <SelectItem key={code} value={code}>
                    {LANGUAGE_LABELS[code]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Script variant"
            htmlFor="scriptVariant"
            required
            error={fieldErrors.scriptVariant}
            hint="Unicode equality does not imply linguistic equivalence"
          >
            <Select
              value={values.scriptVariant}
              onValueChange={(v) => patch('scriptVariant', v as ScriptVariant)}
            >
              <SelectTrigger id="scriptVariant" aria-invalid={!!fieldErrors.scriptVariant}>
                <SelectValue placeholder="Select script" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(SCRIPT_VARIANT_LABELS) as ScriptVariant[]).map((variant) => (
                  <SelectItem key={variant} value={variant}>
                    {SCRIPT_VARIANT_LABELS[variant]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Stroke count"
            htmlFor="strokeCount"
            required
            error={fieldErrors.strokeCount}
          >
            <Input
              id="strokeCount"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={values.strokeCount}
              onChange={(e) => patch('strokeCount', e.target.value)}
              aria-invalid={!!fieldErrors.strokeCount}
              aria-describedby={fieldErrors.strokeCount ? 'strokeCount-error' : undefined}
            />
          </FormField>

          <FormField
            label="Publish state"
            htmlFor="status"
            error={fieldErrors.status}
            hint="Learners only see published characters"
          >
            <Select
              value={values.status}
              onValueChange={(v) => patch('status', v as ContentStatus)}
            >
              <SelectTrigger id="status">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="PUBLISHED">Published</SelectItem>
                <SelectItem value="ARCHIVED">Archived</SelectItem>
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Radical"
            htmlFor="radical"
            error={fieldErrors.radical}
            className="sm:col-span-2"
          >
            <Input
              id="radical"
              value={values.radical}
              onChange={(e) => patch('radical', e.target.value)}
              aria-invalid={!!fieldErrors.radical}
              maxLength={255}
              autoComplete="off"
            />
          </FormField>

          <FormField
            label="Meaning summary"
            htmlFor="meaningSummary"
            error={fieldErrors.meaningSummary}
            className="sm:col-span-2"
            hint="Short gloss shown in lists"
          >
            <Textarea
              id="meaningSummary"
              value={values.meaningSummary}
              onChange={(e) => patch('meaningSummary', e.target.value)}
              aria-invalid={!!fieldErrors.meaningSummary}
              rows={2}
              maxLength={2000}
            />
          </FormField>

          <FormField
            label="Writing standard"
            htmlFor="writingStandard"
            error={fieldErrors.writingStandard}
            className="sm:col-span-2"
            hint="e.g. JIS X 0208 or GB 18030"
          >
            <Input
              id="writingStandard"
              value={values.writingStandard}
              onChange={(e) => patch('writingStandard', e.target.value)}
              aria-invalid={!!fieldErrors.writingStandard}
              maxLength={100}
              autoComplete="off"
            />
          </FormField>
        </CardContent>
      </Card>

      {/* Readings */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Readings</CardTitle>
              <CardDescription>
                Repeatable reading rows (FR-010). Order is preserved.
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addReading}>
              Add reading
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {fieldErrors.readings ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {fieldErrors.readings}
            </p>
          ) : null}
          {values.readings.map((reading, index) => (
            <div
              key={index}
              className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[160px_1fr_auto]"
            >
              <FormField
                label="Type"
                htmlFor={`reading-type-${index}`}
                error={fieldErrors[`readings.${index}.type`]}
              >
                <Select
                  value={reading.type}
                  onValueChange={(v) => updateReading(index, { type: v as ReadingType })}
                >
                  <SelectTrigger id={`reading-type-${index}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {readingTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {READING_TYPE_LABELS[type] ?? type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField
                label="Value"
                htmlFor={`reading-value-${index}`}
                required
                error={fieldErrors[`readings.${index}.value`]}
              >
                <Input
                  id={`reading-value-${index}`}
                  value={reading.value}
                  onChange={(e) => updateReading(index, { value: e.target.value })}
                  aria-invalid={!!fieldErrors[`readings.${index}.value`]}
                  maxLength={255}
                  autoComplete="off"
                />
              </FormField>
              <div className="flex items-end gap-2">
                <FormField
                  label="Notes"
                  htmlFor={`reading-notes-${index}`}
                  error={fieldErrors[`readings.${index}.notes`]}
                  className="flex-1"
                >
                  <Input
                    id={`reading-notes-${index}`}
                    value={reading.notes ?? ''}
                    onChange={(e) => updateReading(index, { notes: e.target.value })}
                    maxLength={1000}
                    autoComplete="off"
                  />
                </FormField>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mb-0.5 shrink-0 text-destructive hover:text-destructive"
                  onClick={() => removeReading(index)}
                  disabled={values.readings.length <= 1}
                  aria-label={`Remove reading ${index + 1}`}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Meanings */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Meanings</CardTitle>
              <CardDescription>
                Repeatable gloss rows (FR-011). Language is the gloss language (e.g. en, vi).
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addMeaning}>
              Add meaning
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {fieldErrors.meanings ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {fieldErrors.meanings}
            </p>
          ) : null}
          {values.meanings.map((meaning, index) => (
            <div
              key={index}
              className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[1fr_140px_auto]"
            >
              <FormField
                label="Meaning"
                htmlFor={`meaning-${index}`}
                required
                error={fieldErrors[`meanings.${index}.meaning`]}
              >
                <Input
                  id={`meaning-${index}`}
                  value={meaning.meaning}
                  onChange={(e) => updateMeaning(index, { meaning: e.target.value })}
                  aria-invalid={!!fieldErrors[`meanings.${index}.meaning`]}
                  maxLength={1000}
                  autoComplete="off"
                />
              </FormField>
              <FormField
                label="Gloss language"
                htmlFor={`meaning-lang-${index}`}
                required
                error={fieldErrors[`meanings.${index}.language`]}
              >
                <Input
                  id={`meaning-lang-${index}`}
                  value={meaning.language}
                  onChange={(e) => updateMeaning(index, { language: e.target.value })}
                  aria-invalid={!!fieldErrors[`meanings.${index}.language`]}
                  maxLength={10}
                  autoComplete="off"
                  placeholder="en"
                />
              </FormField>
              <div className="flex items-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => removeMeaning(index)}
                  disabled={values.meanings.length <= 1}
                  aria-label={`Remove meaning ${index + 1}`}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Curriculum mappings */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Curriculum mappings</CardTitle>
              <CardDescription>
                Optional track/level assignments (FR-015). A character may map to multiple
                standards.
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addMapping}>
              Add mapping
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {values.curriculumMappings.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No curriculum mappings yet. Characters without mappings are still editable and can be
              assigned later.
            </p>
          ) : null}
          {values.curriculumMappings.map((mapping, index) => (
            <CurriculumMappingRow
              key={index}
              index={index}
              mapping={mapping}
              tracks={tracks ?? []}
              fieldErrors={fieldErrors}
              onChange={(patchRow) => updateMapping(index, patchRow)}
              onRemove={() => removeMapping(index)}
              canRemove
            />
          ))}
        </CardContent>
      </Card>

      {/* Example sentences (JSON editor) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Example sentences</CardTitle>
          <CardDescription>
            Optional JSON array of{' '}
            <code className="text-xs">
              {'{ "text": "...", "reading": "...", "meaning": "...", "language": "en" }'}
            </code>{' '}
            objects. Leave empty for no sentences.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormField
            label="Sentences (JSON)"
            htmlFor="sentencesJson"
            error={fieldErrors.sentencesJson}
            className="sm:col-span-2"
          >
            <Textarea
              id="sentencesJson"
              value={values.sentencesJson}
              onChange={(e) => patch('sentencesJson', e.target.value)}
              aria-invalid={!!fieldErrors.sentencesJson}
              aria-describedby={fieldErrors.sentencesJson ? 'sentencesJson-error' : undefined}
              rows={8}
              spellCheck={false}
              placeholder='[{"text": "今日はいい天気です。", "reading": "きょうはいいてんきです。", "meaning": "The weather is nice today.", "language": "en"}]'
            />
          </FormField>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={submitting} disabled={submitting}>
          {isEdit ? 'Save changes' : 'Create character'}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push('/admin/characters')}
          disabled={submitting}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

interface CurriculumMappingRowProps {
  index: number;
  mapping: CurriculumMappingInput;
  tracks: Array<{ id: string; name: string; code: string }>;
  fieldErrors: Record<string, string>;
  onChange: (patch: Partial<CurriculumMappingInput>) => void;
  onRemove: () => void;
  canRemove: boolean;
}

function CurriculumMappingRow({
  index,
  mapping,
  tracks,
  fieldErrors,
  onChange,
  onRemove,
  canRemove,
}: CurriculumMappingRowProps) {
  const { data: levels, isLoading: levelsLoading } = useLevels(mapping.trackId);

  return (
    <div className="space-y-3 rounded-md border border-border p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Track"
          htmlFor={`mapping-track-${index}`}
          required
          error={fieldErrors[`curriculumMappings.${index}.trackId`]}
        >
          <Select
            value={mapping.trackId}
            onValueChange={(trackId) => onChange({ trackId, levelId: '' })}
          >
            <SelectTrigger
              id={`mapping-track-${index}`}
              aria-invalid={!!fieldErrors[`curriculumMappings.${index}.trackId`]}
            >
              <SelectValue placeholder="Select track" />
            </SelectTrigger>
            <SelectContent>
              {tracks.map((track) => (
                <SelectItem key={track.id} value={track.id}>
                  {track.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          label="Level"
          htmlFor={`mapping-level-${index}`}
          required
          error={fieldErrors[`curriculumMappings.${index}.levelId`]}
          hint={
            !mapping.trackId
              ? 'Select a track first'
              : levelsLoading
                ? 'Loading levels…'
                : undefined
          }
        >
          <Select
            value={mapping.levelId}
            onValueChange={(levelId) => onChange({ levelId })}
            disabled={!mapping.trackId || levelsLoading}
          >
            <SelectTrigger
              id={`mapping-level-${index}`}
              aria-invalid={!!fieldErrors[`curriculumMappings.${index}.levelId`]}
            >
              <SelectValue placeholder="Select level" />
            </SelectTrigger>
            <SelectContent>
              {(levels ?? []).map((level) => (
                <SelectItem key={level.id} value={level.id}>
                  {level.code} — {level.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          label="Curriculum version"
          htmlFor={`mapping-version-${index}`}
          required
          error={fieldErrors[`curriculumMappings.${index}.curriculumVersion`]}
          hint="e.g. jlpt-oriented-2026"
        >
          <Input
            id={`mapping-version-${index}`}
            value={mapping.curriculumVersion}
            onChange={(e) => onChange({ curriculumVersion: e.target.value })}
            aria-invalid={!!fieldErrors[`curriculumMappings.${index}.curriculumVersion`]}
            maxLength={50}
            autoComplete="off"
          />
        </FormField>

        <FormField
          label="Classification"
          htmlFor={`mapping-class-${index}`}
          required
          error={fieldErrors[`curriculumMappings.${index}.classification`]}
          hint="e.g. N5 or BEGINNER"
        >
          <Input
            id={`mapping-class-${index}`}
            value={mapping.classification}
            onChange={(e) => onChange({ classification: e.target.value })}
            aria-invalid={!!fieldErrors[`curriculumMappings.${index}.classification`]}
            maxLength={50}
            autoComplete="off"
          />
        </FormField>
      </div>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={onRemove}
          disabled={!canRemove}
          aria-label={`Remove curriculum mapping ${index + 1}`}
        >
          Remove mapping
        </Button>
      </div>
    </div>
  );
}
