/**
 * Furigana (ruby) rendering for Japanese vocabulary.
 * Chinese entries fall back to a spaced pinyin line under the term.
 */

import type { CharacterVocabularyItem } from "@kanjihanzi/shared";
import { cn } from "@/lib/utils";

interface FuriganaProps {
  term: string;
  reading?: string;
  language: string;
  className?: string;
}

/**
 * Renders a term with furigana via <ruby>/<rt> for Japanese, or a stacked
 * spaced layout when a reading is present for other languages.
 */
export function Furigana({ term, reading, language, className }: FuriganaProps) {
  if (!reading) {
    return <span className={cn("font-medium", className)}>{term}</span>;
  }

  if (language === "ja") {
    return (
      <ruby
        className={cn("font-medium", className)}
        style={{ rubyAlign: "center" }}
      >
        {term}
        <rt
          className="text-muted-foreground"
          style={{ fontSize: "0.55em", lineHeight: 1.2 }}
        >
          {reading}
        </rt>
      </ruby>
    );
  }

  // Spaced layout (task allows ruby or spaced): term above, reading below.
  return (
    <span
      className={cn(
        "inline-flex flex-col items-center leading-tight",
        className,
      )}
    >
      <span className="font-medium">{term}</span>
      <span className="text-xs text-muted-foreground">{reading}</span>
    </span>
  );
}

interface VocabularyFuriganaProps {
  item: CharacterVocabularyItem;
  className?: string;
}

/** Convenience wrapper around a vocabulary row's term + reading. */
export function VocabularyTerm({ item, className }: VocabularyFuriganaProps) {
  return (
    <Furigana
      term={item.term}
      reading={item.reading}
      language={item.language}
      className={className}
    />
  );
}
