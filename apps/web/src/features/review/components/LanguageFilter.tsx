"use client";

/**
 * Language filter for the due queue (PRD section 24.4):
 * "Offer language-specific filters" so one track cannot crowd out the other.
 */

import { cn } from "@/lib/utils";
import type { ReviewLanguageFilter } from "../types";

export interface LanguageFilterProps {
  value: ReviewLanguageFilter;
  onChange: (value: ReviewLanguageFilter) => void;
  disabled?: boolean;
}

const OPTIONS: ReadonlyArray<{
  value: ReviewLanguageFilter;
  label: string;
}> = [
  { value: "all", label: "All" },
  { value: "ja", label: "Japanese" },
  { value: "zh", label: "Chinese" },
];

export function LanguageFilter({
  value,
  onChange,
  disabled = false,
}: LanguageFilterProps) {
  return (
    <div
      role="group"
      aria-label="Filter review queue by language"
      className="flex flex-wrap items-center gap-2"
    >
      {OPTIONS.map((option) => {
        const isActive = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
            className={cn(
              "px-3 py-1.5 text-sm rounded-md border transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              isActive
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background hover:bg-muted border-border",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
