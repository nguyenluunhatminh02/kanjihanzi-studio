/**
 * Small presentation helpers for the review queue.
 */

/** Format a due timestamp as a compact relative string, e.g. "2 hours ago". */
export function formatDueAt(dueAt: string, now: number = Date.now()): string {
  const target = new Date(dueAt).getTime();
  if (Number.isNaN(target)) return "unknown";

  const diffMs = target - now;
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  const minutes = Math.round(diffMs / 60_000);
  if (Math.abs(minutes) < 60) {
    return formatter.format(minutes, "minute");
  }

  const hours = Math.round(diffMs / 3_600_000);
  if (Math.abs(hours) < 24) {
    return formatter.format(hours, "hour");
  }

  return formatter.format(Math.round(diffMs / 86_400_000), "day");
}

/** Join character meanings for compact display. */
export function formatMeanings(meanings: readonly string[], max = 3): string {
  if (meanings.length === 0) return "No meaning listed";
  const visible = meanings.slice(0, max).join(", ");
  const remaining = meanings.length - max;
  return remaining > 0 ? `${visible} +${remaining} more` : visible;
}

/** Human label for a language code. */
export function languageLabel(language: "ja" | "zh"): string {
  return language === "ja" ? "Japanese" : "Chinese";
}
