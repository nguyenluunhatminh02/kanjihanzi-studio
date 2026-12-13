/**
 * Sentence input form with language selection, examples, and analysis trigger.
 */

'use client';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clipboard, Trash2, Sparkles } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LanguageSelector } from './LanguageSelector';
import { useSentencePracticeStore } from '../stores/sentence-practice.store';
import { useAnalyzeSentence, detectLanguageHint } from '../hooks/useSentenceAnalysis';
import { SENTENCE_PRACTICE_MAX_TEXT_LENGTH } from '../types';

const EXAMPLE_SENTENCES = [
  {
    text: '我每天早上七点起床，然后去学校学习中文。',
    language: 'zh' as const,
    label: 'Chinese Example',
  },
  {
    text: '私は毎日日本語を勉強しています。',
    language: 'ja' as const,
    label: 'Japanese Example',
  },
];

export function SentenceInput() {
  const router = useRouter();
  const {
    inputText,
    language,
    scriptVariant,
    setInputText,
    setLanguage,
    setScriptVariant,
    setSession,
  } = useSentencePracticeStore();

  const { analyze, isLoading, error } = useAnalyzeSentence();
  const [languageHint, setLanguageHint] = useState<'ja' | 'zh' | null>(null);

  const charCount = inputText.length;
  const isOverLimit = charCount > SENTENCE_PRACTICE_MAX_TEXT_LENGTH;
  const isEmpty = !inputText.trim();
  const canAnalyze = !isEmpty && !isOverLimit && !isLoading;

  const handleTextChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const text = e.target.value;
      setInputText(text);

      // Update language hint
      const hint = detectLanguageHint(text);
      setLanguageHint(hint);
    },
    [setInputText],
  );

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      setInputText(text);
      const hint = detectLanguageHint(text);
      setLanguageHint(hint);
    } catch (err) {
      console.error('Failed to paste:', err);
    }
  }, [setInputText]);

  const handleClear = useCallback(() => {
    setInputText('');
    setLanguageHint(null);
  }, [setInputText]);

  const handleExampleClick = useCallback(
    (text: string, lang: 'ja' | 'zh') => {
      setInputText(text);
      setLanguage(lang);
      setLanguageHint(lang);
    },
    [setInputText, setLanguage],
  );

  const handleAnalyze = useCallback(async () => {
    if (!canAnalyze) return;

    try {
      const result = await analyze({
        text: inputText,
        language,
        scriptVariant,
      });

      setSession(result.sessionId, result.characters, result.originalText);

      // Persist guest secret for subsequent session/complete/sync calls.
      if (result.guestToken) {
        try {
          sessionStorage.setItem(
            `sentence-guest-token:${result.sessionId}`,
            result.guestToken,
          );
        } catch {
          // sessionStorage may be unavailable; analysis still works until reload.
        }
      }

      // Full Next.js navigation so useSearchParams / waitForURL both see ?session=.
      router.push(`/practice/sentence?session=${encodeURIComponent(result.sessionId)}`);
    } catch (err) {
      console.error('Analysis failed:', err);
    }
  }, [canAnalyze, inputText, language, scriptVariant, analyze, setSession, router]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Practice Any Japanese or Chinese Sentence</CardTitle>
        <CardDescription>
          Paste a sentence to learn every character. We&apos;ll break it down and help you practice each
          one.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Language selector */}
        <LanguageSelector
          language={language}
          scriptVariant={scriptVariant}
          onLanguageChange={setLanguage}
          onScriptVariantChange={setScriptVariant}
          disabled={isLoading}
        />

        {/* Text input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="sentence-input" className="text-sm font-medium">
              Your Sentence
            </label>
            <span
              className={`text-sm ${isOverLimit ? 'text-destructive' : 'text-muted-foreground'}`}
            >
              {charCount} / {SENTENCE_PRACTICE_MAX_TEXT_LENGTH}
            </span>
          </div>
          <Textarea
            id="sentence-input"
            placeholder="Paste your Japanese or Chinese sentence here..."
            value={inputText}
            onChange={handleTextChange}
            disabled={isLoading}
            className="min-h-[120px] resize-y font-mono text-base"
            aria-invalid={isOverLimit}
            aria-describedby={isOverLimit ? 'char-limit-error' : undefined}
          />
          {isOverLimit && (
            <p id="char-limit-error" className="text-sm text-destructive">
              Text exceeds maximum length of {SENTENCE_PRACTICE_MAX_TEXT_LENGTH} characters.
            </p>
          )}
        </div>

        {/* Language hint */}
        {languageHint && languageHint !== language && (
          <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950">
            <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <p className="text-sm text-blue-800 dark:text-blue-200">
              This looks like {languageHint === 'ja' ? 'Japanese' : 'Chinese'} text. Consider
              switching the language selector.
            </p>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2">
          <Button onClick={handlePaste} variant="outline" disabled={isLoading}>
            <Clipboard className="mr-2 h-4 w-4" />
            Paste
          </Button>
          <Button onClick={handleClear} variant="outline" disabled={isEmpty || isLoading}>
            <Trash2 className="mr-2 h-4 w-4" />
            Clear
          </Button>
          <Button onClick={handleAnalyze} disabled={!canAnalyze} className="ml-auto">
            {isLoading ? (
              <>
                <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Analyze
              </>
            )}
          </Button>
        </div>

        {/* Error display */}
        {error && (
          <div className="rounded-lg border border-destructive bg-destructive/10 p-3">
            <p className="text-sm text-destructive">
              {error instanceof Error ? error.message : 'Analysis failed. Please try again.'}
            </p>
          </div>
        )}

        {/* Example sentences */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Try an example:</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_SENTENCES.map((example, idx) => (
              <Button
                key={idx}
                variant="ghost"
                size="sm"
                onClick={() => handleExampleClick(example.text, example.language)}
                disabled={isLoading}
                className="h-auto whitespace-normal p-2 text-left font-mono text-xs"
              >
                <Badge variant="outline" className="mr-2 text-[10px]">
                  {example.label}
                </Badge>
                {example.text}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
