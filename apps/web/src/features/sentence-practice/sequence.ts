/**
 * Pure sequence helpers for the sentence-practice sidebar.
 *
 * The session's character rows exclude whitespace/punctuation tokens (the API
 * parser skips WHITESPACE + PUNCTUATION), so `characters` is NOT a dense
 * 0..n-1 list: `array index !== position` whenever the sentence contains a
 * gap (e.g. "我每天早上七点起床，然后…" — the comma is not a row, so the row
 * after it has position 10 while sitting at array index 9).
 *
 * Everything that must track "the character currently being practiced" therefore
 * keys off `char.position` (the route param), never the array index. The
 * displayed ordinal counts practiceable rows only, matching next/prev
 * navigation which is also derived from the practiceable sequence.
 */

/** Minimal shape needed to place a character in the sequence. */
export interface SequenceCharacterLike {
  position: number;
  practiceStatus: string;
  strokeDataStatus: string;
}

/**
 * A row the learner can actually practise: not UNSUPPORTED and stroke
 * geometry is AVAILABLE. Mirrors the practiceable filter in
 * usePracticeSessionSentence (next/prev navigation).
 */
export function isPracticeableCharacter(char: SequenceCharacterLike): boolean {
  return char.practiceStatus !== 'UNSUPPORTED' && char.strokeDataStatus === 'AVAILABLE';
}

/** Sidebar chip: original row plus current-marker + route href. */
export interface CharacterSequenceItem<T extends SequenceCharacterLike> {
  isCurrent: boolean;
  href: string;
}

/**
 * Build the sidebar chip list. `isCurrent` compares `char.position` against
 * the route position — array index is wrong once punctuation creates gaps.
 */
export function buildCharacterSequence<T extends SequenceCharacterLike>(
  characters: readonly T[],
  currentPosition: number,
  sessionId: string,
): Array<T & CharacterSequenceItem<T>> {
  return characters.map((char) => ({
    ...char,
    isCurrent: char.position === currentPosition,
    href: `/practice/sentence/${sessionId}/character/${char.position}`,
  }));
}

/** 1-based ordinal of the current character within the practiceable sequence. */
export interface CharacterOrdinal {
  ordinal: number;
  total: number;
}

/**
 * "Position X of Y" for the glyph panel.
 *
 * X = 1-based index of `currentPosition` inside the practiceable rows (NOT
 * `currentPosition + 1`, which overshoots whenever punctuation is skipped).
 * Y = practiceable row count (equals `characters.length` only when every row
 * is practiceable). Falls back to position-based numbering when the current
 * row is not in the practiceable list (defensive; the workspace renders the
 * unsupported screen before this label in that case).
 */
export function getCharacterOrdinal(
  characters: readonly SequenceCharacterLike[],
  currentPosition: number,
): CharacterOrdinal {
  const practiceable = characters.filter(isPracticeableCharacter);
  const index = practiceable.findIndex((char) => char.position === currentPosition);
  return {
    ordinal: index >= 0 ? index + 1 : currentPosition + 1,
    total: practiceable.length,
  };
}
