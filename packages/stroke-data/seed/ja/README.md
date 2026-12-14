# seed/ja — Japanese Kanji stroke seed data

Licensed KanjiVG stroke-order assets for the Japanese track, with a clear
fallback chain. **Do not treat this directory as synthetic-only.**

## Source priority

1. **KanjiVG** (primary, current corpus) — https://kanjivg.tagaini.net/
   - License: **CC BY-SA 3.0** (attribution required; adaptations share-alike)
   - Copyright (C) 2009/2010/2011 Ulrich Apel
   - Asset `qualityStatus`: **REVIEWED**, `directionVerified: true`
   - `source.license`: `"CC BY-SA 3.0"`
   - Ingested via `scripts/import-kanjivg.ts` / the KanjiVG adapter
   - DB seed marks ingested KanjiVG sets as **VERIFIED** (public stroke endpoint)

2. **HanziWriter fallback** — for glyphs missing from KanjiVG when a licensed
   hanzi-writer-data entry is available (same APL provenance as the ZH corpus).

3. **Synthetic placeholders (last resort only)** — deterministic centerlines
   generated from `(glyph, strokeCount)` when no licensed source has the glyph:
   - `qualityStatus: "UNVERIFIED"`
   - `directionVerified: false`
   - `source.license: "UNVERIFIED-SEED"`
   - Never use these for production stroke-order evaluation.

## Current counts (2026-12-14)

| Source     | Files | qualityStatus | License        |
| ---------- | ----- | ------------- | -------------- |
| KanjiVG    | 125   | REVIEWED      | CC BY-SA 3.0   |
| HanziWriter| 0     | —             | APL (unused)   |
| Synthetic  | 0     | —             | UNVERIFIED-SEED|
| **Total**  | **125** | all REVIEWED |                |

All 125 catalog entries currently resolve to KanjiVG assets. Synthetic
generation remains available inside `index.ts` but is not part of the shipped
corpus.

## Contents

```
seed/ja/
  characters.ts     Seed character metadata (readings/meanings) for the track
  index.ts          Deterministic generator + catalog (see Regenerating)
  index.json        Emitted index listing every generated/imported asset
  mnemonics.ts      Optional mnemonic stories
  sentences.ts      Optional example sentences
  kanji/            Emitted JSON files, one per character (Unicode hex name)
  README.md         This file
```

## Geometry

- Coordinate system: KanjiVG native **109 × 109** (normalized to 0..1 in the
  shared `NormalizedPoint` contract on the client).
- Each stroke: directional `centerline`, start/end anchors, outline path.
- Stroke count per character matches the catalog / KanjiVG source exactly.

## Dataset metadata

| Field               | Value (KanjiVG assets)   |
| ------------------- | ------------------------ |
| `writingStandard`   | `JAPANESE_STANDARD`      |
| `datasetVersion`    | `hanziwriter-2.0.1` / KanjiVG import version |
| `scriptVariant`     | `JAPANESE_KANJI`         |
| `languageCode`      | `ja`                     |
| `qualityStatus`     | `REVIEWED`               |
| `directionVerified` | `true`                   |
| `source.license`    | `CC BY-SA 3.0`           |

## Regenerating

```bash
# 1. Rebuild the catalog + any synthetic fallbacks (deterministic)
npx tsx packages/stroke-data/seed/ja/index.ts

# 2. Re-import licensed KanjiVG over the synthetic layer (REQUIRED after step 1)
npx tsx packages/stroke-data/scripts/import-kanjivg.ts

# 3. Refresh the public asset copy + re-seed the DB
node scripts/verify-stroke-assets.mjs
npm run db:seed --workspace=@kanjihanzi/db
```

**Warning:** running only step 1 rebuilds synthetic assets and would clobber
KanjiVG imports. Always run step 2 afterwards. Output of step 1 alone is
deterministic (byte-identical on re-run).

## Attribution (required when redistributing)

- KanjiVG by Ulrich Apel — https://kanjivg.tagaini.net/
- Licensed under CC BY-SA 3.0 — https://creativecommons.org/licenses/by-sa/3.0/
- Copyright (C) 2009/2010/2011 Ulrich Apel
- See also `apps/api/public/strokes/LICENSE` and `packages/stroke-data/NOTICE`
