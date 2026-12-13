/**
 * Seed dataset picker (PRD 21.3 — select from packages/stroke-data seed).
 *
 * Searchable list of bundled seed assets; selecting one loads its geometry
 * and provenance so the import form can be pre-filled.
 */
"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SEED_CATALOG,
  loadSeedAsset,
  searchSeedCatalog,
  seedAssetToImportRequest,
  type SeedAsset,
  type SeedCatalogEntry,
} from "../seed";
import type { ImportStrokeDataRequest } from "@kanjihanzi/shared";

export interface SeedPickerProps {
  /** Called when the admin confirms a seed selection. */
  onSelect: (
    entry: SeedCatalogEntry,
    asset: SeedAsset,
    request: ImportStrokeDataRequest
  ) => void;
}

const LANGUAGE_OPTIONS = [
  { value: "all", label: "All languages" },
  { value: "ja", label: "Japanese (ja)" },
  { value: "zh", label: "Chinese (zh)" },
] as const;

export function SeedPicker({ onSelect }: SeedPickerProps) {
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState<(typeof LANGUAGE_OPTIONS)[number]["value"]>(
    "all"
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const results = useMemo(() => {
    const base = searchSeedCatalog(query);
    return language === "all"
      ? base
      : base.filter((entry) => entry.language === language);
  }, [query, language]);

  const selected = useMemo(
    () => SEED_CATALOG.find((entry) => entry.key === selectedKey) ?? null,
    [selectedKey]
  );

  const handleConfirm = () => {
    if (!selected) return;
    const asset = loadSeedAsset(selected);
    if (!asset) return;
    onSelect(selected, asset, seedAssetToImportRequest(selected, asset));
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="space-y-1.5">
          <Label htmlFor="seed-search">Search seed assets</Label>
          <Input
            id="seed-search"
            placeholder="Glyph, U+ code point or character id…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="seed-language">Language</Label>
          <Select value={language} onValueChange={(value) => setLanguage(value as typeof language)}>
            <SelectTrigger id="seed-language" className="w-full sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div
        className="max-h-64 overflow-y-auto rounded-lg border"
        role="listbox"
        aria-label="Seed asset results"
      >
        {results.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            No seed assets match “{query}”.
          </p>
        ) : (
          <ul className="divide-y">
            {results.slice(0, 100).map((entry) => {
              const isSelected = entry.key === selectedKey;
              return (
                <li key={entry.key}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => setSelectedKey(entry.key)}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors ${
                      isSelected
                        ? "bg-primary/10 ring-1 ring-inset ring-primary/40"
                        : "hover:bg-muted/60"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-lg leading-none">{entry.glyph}</span>
                      <span className="text-muted-foreground">
                        {entry.unicodeSequence}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="outline" className="text-[10px]">
                        {entry.scriptVariant}
                      </Badge>
                      {entry.strokeCount} strokes
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {results.length > 100 && (
        <p className="text-xs text-muted-foreground">
          Showing first 100 of {results.length} matches — refine the search to narrow down.
        </p>
      )}

      <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3">
        <div className="min-w-0 text-sm">
          {selected ? (
            <>
              <p className="font-medium">
                {selected.glyph} · {selected.writingStandard}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {selected.datasetVersion} · {selected.path}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">Select a seed asset to preview and import.</p>
          )}
        </div>
        <Button type="button" onClick={handleConfirm} disabled={!selected}>
          Use this asset
        </Button>
      </div>
    </div>
  );
}
