# KanjiVG — source record (PRD 21.2)

| Field          | Value                                                              |
| -------------- | ------------------------------------------------------------------ |
| name           | KanjiVG                                                            |
| url            | https://github.com/KanjiVG/kanjivg                                 |
| release        | https://github.com/KanjiVG/kanjivg/releases/tag/r20260714          |
| archive        | `kanjivg-20260714-all.zip` (stored in this directory)              |
| archive sha256 | `534bd222052f4960747ff624014e426b08052164a837b15044f58517e85e4db5` |
| version        | r20260714 (release date 2026-07-14)                                |
| download date  | 2026-12-13                                                         |
| license        | CC BY-SA 3.0 (Creative Commons Attribution-ShareAlike 3.0)         |
| license URL    | https://creativecommons.org/licenses/by-sa/3.0/                    |
| copyright      | Copyright (C) 2009/2010/2011 Ulrich Apel                           |
| project site   | https://kanjivg.tagaini.net/                                       |
| attribution    | KanjiVG by Ulrich Apel — https://kanjivg.tagaini.net/              |
| redistribution | Permitted under CC BY-SA 3.0 (share alike applies to adaptations)  |
| derivatives    | Permitted under CC BY-SA 3.0                                       |
| commercial use | Permitted under CC BY-SA 3.0                                       |

## Contents

- `kanjivg-20260714-all.zip` — full release archive as published on GitHub Releases.
- `kanji/*.svg` — the subset of KanjiVG stroke-path SVGs used by the Japanese seed
  dataset (`packages/stroke-data/seed/ja/`), extracted from the archive above.
  Filenames are lowercase code points padded to five hex digits (e.g. `04e00.svg`
  for U+4E00).

## Transformation

Imported through `@kanjihanzi/stroke-data` KanjiVG adapter
(`src/import/adapters/kanjivg.adapter.ts`): SVG path data is flattened to
centerlines and normalized to the 0..1 space; stroke order follows path order in
each file. See `packages/stroke-data/NOTICE` for the attribution notice shipped
with derived assets.
