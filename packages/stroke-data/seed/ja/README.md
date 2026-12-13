# seed/ja — Japanese Kanji synthetic stroke seed data

**This directory contains synthetic seed data for development and pipeline testing only.**

The stroke geometry in these files is **NOT authoritative**. Every asset is marked:

- `qualityStatus: "UNVERIFIED"`
- `directionVerified: false`
- `source.license: "UNVERIFIED-SEED"`

Do **not** use these centerlines for production stroke-order evaluation. They exist so the
handwriting pipeline (import, validation, publishing, animation, evaluation) has something
to consume before a licensed corpus is integrated.

## Contents

```
seed/ja/
  index.ts          Deterministic generator (100 N5-oriented Kanji)
  index.json        Emitted index listing every generated asset
  kanji/            Emitted JSON files, one per character (named by Unicode hex)
  README.md         This file
```

## Catalog

100 beginner Kanji selected from JLPT N5 vocabulary, covering:

- Numbers: 一二三四五六七八九十百千万円
- Elements/nature: 日月火水木金土山川田天雨雪風花林森空
- Body: 人口手目耳足
- Directions: 上下左右中東南西北
- People/family: 男女子
- Time: 年今时分午前後間時
- Common verbs/actions: 見行来出休立書読話聞食
- Places: 駅町村市県本国内外
- School/learning: 学校名問
- Adjectives/colors: 大小多少高安新古長白黒青赤
- Objects: 車

Stroke counts follow standard Japanese Kanji dictionaries (Jouyou Kanji).

## Geometry

- Coordinate system: 1000 x 1000 (normalized to 0..1 in the shared `NormalizedPoint` contract).
- Centerlines are synthetic polylines generated deterministically from `(glyph, strokeCount)`.
- Each stroke has plausible start/end anchors and a centerline of 8–16 sampled points.
- Stroke count per character matches the catalog value exactly.

## Dataset metadata

| Field              | Value                                    |
| ------------------ | ---------------------------------------- |
| `writingStandard`  | `JAPANESE_STANDARD`                      |
| `datasetVersion`   | `seed-2026.01`                           |
| `scriptVariant`    | `JAPANESE_KANJI`                         |
| `languageCode`     | `ja`                                     |
| `qualityStatus`    | `UNVERIFIED`                             |
| `directionVerified`| `false`                                  |

## Regenerating

```bash
npx tsx packages/stroke-data/seed/ja/index.ts
```

This re-emits all 100 JSON files and `index.json`. Output is deterministic: running
twice produces byte-identical files.

## Replacing with real data

When a licensed stroke-order corpus becomes available (e.g. KanjiVG with proper
attribution, or a commercial Japanese stroke-order dataset), replace these files
by:

1. Importing through `POST /admin/stroke-data/import` with the real source metadata.
2. Running validation (`POST /admin/stroke-data/:id/validate`).
3. Publishing (`POST /admin/stroke-data/:id/publish`).

The seed files can then be deleted or archived. The pipeline contract
(`CharacterStrokeData` from `@kanjihanzi/shared`) is the same.
