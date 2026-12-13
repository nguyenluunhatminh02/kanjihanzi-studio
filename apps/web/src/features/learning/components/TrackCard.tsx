/**
 * Track selection card for the /learn page (PRD 10.1).
 * Shows language name, track description and level count.
 */

import Link from "next/link";
import type { TrackSummary } from "@kanjihanzi/shared";
import { cn } from "@/lib/utils";
import { languageToPathSegment } from "../api/queries";

interface TrackCardProps {
  track: TrackSummary;
  description?: string;
}

const TRACK_STYLES: Record<string, { accent: string; glyph: string; badge: string }> = {
  ja: {
    accent: "bg-[#1a1a1a] text-[#faf8f3]",
    glyph: "日",
    badge: "Nihongo",
  },
  zh: {
    accent: "bg-[#c23a2b] text-[#faf8f3]",
    glyph: "中",
    badge: "Zhongwen",
  },
};

export function TrackCard({ track, description }: TrackCardProps) {
  const style = TRACK_STYLES[track.language] ?? TRACK_STYLES.ja;
  const segment = languageToPathSegment(track.language);
  const levelCount = track.levels.length;

  return (
    <Link
      href={`/learn/${segment}`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-border",
        "bg-card shadow-sm transition-all duration-300",
        "hover:-translate-y-0.5 hover:shadow-md",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      )}
    >
      <div className="flex items-start justify-between p-6">
        <div>
          <span
            className={cn(
              "inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-widest",
              style.accent,
            )}
          >
            {style.badge}
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-tight">{track.name}</h3>
          {description && (
            <p className="mt-2 text-sm text-muted-foreground line-clamp-2">
              {description}
            </p>
          )}
        </div>
        <span
          aria-hidden="true"
          className="text-5xl leading-none text-muted-foreground/20 transition-colors group-hover:text-foreground/30"
        >
          {style.glyph}
        </span>
      </div>

      <div className="mt-auto border-t border-border bg-muted/30 px-6 py-3">
        <p className="text-xs font-medium text-muted-foreground">
          {levelCount} level{levelCount === 1 ? "" : "s"} ·{" "}
          {track.levels.map((l) => l.code).join(" → ")}
        </p>
      </div>
    </Link>
  );
}
