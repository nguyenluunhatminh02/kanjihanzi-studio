/**
 * Content quality tests for seed data (PRD section 28.7).
 *
 * These tests run against the committed seed dataset:
 *   - character metadata: seed/ja/characters.ts, seed/zh/characters.ts
 *   - stroke assets:      seed/{ja,zh}/index.json + the referenced JSON files
 *
 * They assert the PRD 28.7 publishing invariants so that an invalid seed
 * dataset fails CI before it can be imported or published:
 *
 *   - No published character without a source.
 *   - No published asset without license metadata.
 *   - No published asset with invalid geometry.
 *   - No duplicate logical character identity (language, scriptVariant, unicode).
 *   - Stroke count is consistent between character metadata and stroke sets.
 *   - Every published asset renders in the preview tool.
 *   - Readings use the reading_type appropriate for the language.
 *
 * When a test below fails, the failure message names the exact glyph, path and
 * values so the corresponding seed generator can be fixed.
 */

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { jaSeedCharacters } from '../../seed/ja/characters';
import { zhSeedCharacters } from '../../seed/zh/characters';
import { validateStrokeAsset } from '../cli/validator';
import { renderStrokePreview } from '../cli/preview';

// ---------------------------------------------------------------------------
// Seed data shapes (committed JSON, not typechecked by the build)
// ---------------------------------------------------------------------------

interface Point {
  x: number;
  y: number;
}

interface SeedIndexEntry {
  glyph: string;
  unicodeSequence: string;
  characterId: string;
  scriptVariant: string;
  writingStandard: string;
  strokeCount: number;
  qualityStatus: string;
  path: string;
}

interface SeedIndexFile {
  datasetVersion: string;
  languageCode: 'ja' | 'zh';
  generator: string;
  counts: Record<string, number>;
  characters: SeedIndexEntry[];
}

interface SeedAssetStroke {
  index: number;
  centerline: Point[];
  startAnchor: Point;
  endAnchor: Point;
  directionVerified: boolean;
  qualityStatus: string;
}

interface SeedAsset {
  characterId: string;
  glyph: string;
  unicodeSequence: string;
  languageCode: string;
  scriptVariant?: string;
  writingStandard?: string;
  datasetVersion: string;
  coordinateSystem: { width: number; height: number };
  strokeCount: number;
  strokes: SeedAssetStroke[];
  source?: { name: string; notes?: string; license?: string };
}

interface CharacterMeta {
  glyph: string;
  unicodeSequence: string;
  strokeCount: number;
  meaningSummary: string;
  meanings: string[];
  readings: { type: string; reading: string; sortOrder: number }[];
}

// ---------------------------------------------------------------------------
// Dataset configuration
// ---------------------------------------------------------------------------

const HERE = dirname(fileURLToPath(import.meta.url));
const SEED_ROOT = join(HERE, '..', '..', 'seed');

/** Allowed script variants per language track. */
const SCRIPT_ALLOWED: Record<'ja' | 'zh', ReadonlySet<string>> = {
  ja: new Set(['JAPANESE_KANJI']),
  zh: new Set(['CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL']),
};

/** Allowed reading types per language track (PRD 19.2 ReadingType). */
const READING_TYPES: Record<'ja' | 'zh', ReadonlySet<string>> = {
  ja: new Set(['ONYOMI', 'KUNYOMI']),
  zh: new Set(['PINYIN', 'ZHUYIN']),
};

/** Invalid reading types that must never appear for a language. */
const FORBIDDEN_READING_TYPES: Record<'ja' | 'zh', ReadonlySet<string>> = {
  ja: new Set(['PINYIN', 'ZHUYIN']),
  zh: new Set(['ONYOMI', 'KUNYOMI']),
};

interface DatasetConfig {
  lang: 'ja' | 'zh';
  dir: string;
  /** Script variant used when the metadata file omits one (it always does). */
  charScript: string;
  characters: CharacterMeta[];
}

const DATASETS: DatasetConfig[] = [
  {
    lang: 'ja',
    dir: join(SEED_ROOT, 'ja'),
    charScript: 'JAPANESE_KANJI',
    characters: jaSeedCharacters,
  },
  {
    lang: 'zh',
    dir: join(SEED_ROOT, 'zh'),
    charScript: 'CHINESE_SIMPLIFIED',
    characters: zhSeedCharacters,
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function loadIndex(dir: string): SeedIndexFile {
  return JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as SeedIndexFile;
}

function loadAsset(dir: string, relPath: string): SeedAsset {
  return JSON.parse(readFileSync(join(dir, relPath), 'utf8')) as SeedAsset;
}

function identityKey(lang: string, scriptVariant: string, unicode: string): string {
  return `${lang}|${scriptVariant}|${unicode.toUpperCase()}`;
}

function unicodeOf(glyph: string): string {
  const cp = glyph.codePointAt(0);
  return cp === undefined ? glyph : `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

function isInBounds(p: Point): boolean {
  return (
    Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
  );
}

function codePointCount(glyph: string): number {
  return Array.from(glyph).length;
}

/** Load every asset referenced by an index once, keyed by index entry. */
function loadDataset(dir: string): {
  index: SeedIndexFile;
  entries: { entry: SeedIndexEntry; asset: SeedAsset }[];
} {
  const index = loadIndex(dir);
  const entries = index.characters.map((entry) => ({
    entry,
    asset: loadAsset(dir, entry.path),
  }));
  return { index, entries };
}

// ---------------------------------------------------------------------------
// Per-dataset content quality tests
// ---------------------------------------------------------------------------

for (const dataset of DATASETS) {
  const { lang, dir } = dataset;

  describe(`PRD 28.7 content quality — ${lang} seed dataset`, () => {
    const { index, entries } = loadDataset(dir);

    it('every index entry resolves to a parseable JSON asset file', () => {
      expect(index.characters.length).toBeGreaterThan(0);
      for (const entry of index.characters) {
        const abs = join(dir, entry.path);
        expect(existsSync(abs), `missing seed asset file: ${entry.path}`).toBe(true);
        // loadAsset throws on malformed JSON, which fails the test with the path.
        const asset = loadAsset(dir, entry.path);
        expect(asset, `asset ${entry.path} is not an object`).toBeTypeOf('object');
      }
    });

    it('index counts agree with the listed characters', () => {
      const byScript = new Map<string, number>();
      for (const entry of index.characters) {
        byScript.set(entry.scriptVariant, (byScript.get(entry.scriptVariant) ?? 0) + 1);
      }
      expect(index.counts.total, 'counts.total').toBe(index.characters.length);

      // Count keys in the index are per-language labels, not the raw enum:
      // "japanese" -> JAPANESE_KANJI, "simplified" -> CHINESE_SIMPLIFIED,
      // "traditional" -> CHINESE_TRADITIONAL.
      const COUNT_KEY_TO_SCRIPT: Record<string, string> = {
        japanese: 'JAPANESE_KANJI',
        simplified: 'CHINESE_SIMPLIFIED',
        traditional: 'CHINESE_TRADITIONAL',
      };
      for (const [key, declared] of Object.entries(index.counts)) {
        if (key === 'total') continue;
        const script = COUNT_KEY_TO_SCRIPT[key];
        expect(script, `counts.${key} has no known script mapping`).toBeDefined();
        expect(byScript.get(script!) ?? 0, `counts.${key}`).toBe(declared);
      }
    });

    it('asset identity matches its index entry', () => {
      for (const { entry, asset } of entries) {
        expect(asset.characterId, `${entry.path} characterId`).toBe(entry.characterId);
        expect(asset.glyph, `${entry.path} glyph`).toBe(entry.glyph);
        expect(asset.unicodeSequence.toUpperCase(), `${entry.path} unicodeSequence`).toBe(
          entry.unicodeSequence.toUpperCase(),
        );
        expect(asset.languageCode, `${entry.path} languageCode`).toBe(lang);
        expect(asset.strokeCount, `${entry.path} strokeCount`).toBe(entry.strokeCount);
      }
    });

    it('every asset declares a script variant and writing standard', () => {
      for (const { entry, asset } of entries) {
        expect(
          SCRIPT_ALLOWED[lang].has(asset.scriptVariant ?? ''),
          `${entry.glyph} ${entry.path} has scriptVariant=${String(asset.scriptVariant)}` +
            ` (expected one of ${[...SCRIPT_ALLOWED[lang]].join(', ')})`,
        ).toBe(true);
        expect(
          (asset.writingStandard ?? '').trim(),
          `${entry.glyph} ${entry.path} is missing writingStandard`,
        ).not.toBe('');
        expect(
          asset.scriptVariant,
          `${entry.path} asset scriptVariant must equal index scriptVariant`,
        ).toBe(entry.scriptVariant);
        expect(
          asset.writingStandard,
          `${entry.path} asset writingStandard must equal index writingStandard`,
        ).toBe(entry.writingStandard);
      }
    });

    it('no published character without a source', () => {
      for (const { entry, asset } of entries) {
        expect(
          asset.source?.name?.trim(),
          `${entry.glyph} ${entry.path} has no source.name`,
        ).toBeTruthy();
      }
    });

    it('no published asset without license metadata', () => {
      for (const { entry, asset } of entries) {
        expect(
          asset.source?.license?.trim(),
          `${entry.glyph} ${entry.path} has no source.license`,
        ).toBeTruthy();
      }
    });

    it('placeholder-license assets are never marked verified', () => {
      for (const { entry, asset } of entries) {
        const license = asset.source?.license ?? '';
        if (license !== 'UNVERIFIED-SEED') continue;
        expect(
          entry.qualityStatus,
          `${entry.glyph} ${entry.path} has placeholder license but index qualityStatus=${entry.qualityStatus}`,
        ).toBe('UNVERIFIED');
        for (const stroke of asset.strokes) {
          expect(
            stroke.qualityStatus,
            `${entry.glyph} ${entry.path} stroke ${stroke.index} has placeholder license but qualityStatus=${stroke.qualityStatus}`,
          ).not.toBe('VERIFIED');
        }
      }
    });

    it('geometry is parseable and stays within normalized 0..1 bounds', () => {
      for (const { entry, asset } of entries) {
        const cs = asset.coordinateSystem;
        expect(
          cs && cs.width > 0 && cs.height > 0,
          `${entry.glyph} ${entry.path} coordinateSystem=${JSON.stringify(cs)}`,
        ).toBe(true);

        asset.strokes.forEach((stroke, position) => {
          const where = `${entry.glyph} ${entry.path} stroke ${position}`;
          expect(stroke.index, `${where} index`).toBe(position);
          expect(stroke.centerline.length, `${where} centerline length`).toBeGreaterThanOrEqual(2);
          stroke.centerline.forEach((point, i) => {
            expect(
              isInBounds(point),
              `${where} centerline[${i}]=${JSON.stringify(point)} out of bounds`,
            ).toBe(true);
          });
          expect(
            isInBounds(stroke.startAnchor),
            `${where} startAnchor=${JSON.stringify(stroke.startAnchor)}`,
          ).toBe(true);
          expect(
            isInBounds(stroke.endAnchor),
            `${where} endAnchor=${JSON.stringify(stroke.endAnchor)}`,
          ).toBe(true);

          const first = stroke.centerline[0]!;
          const last = stroke.centerline[stroke.centerline.length - 1]!;
          expect(first, `${where} startAnchor must equal first centerline point`).toEqual(
            stroke.startAnchor,
          );
          expect(last, `${where} endAnchor must equal last centerline point`).toEqual(
            stroke.endAnchor,
          );
        });
      }
    });

    it('declared stroke count equals the number of stroke records', () => {
      for (const { entry, asset } of entries) {
        expect(
          asset.strokes.length,
          `${entry.glyph} ${entry.path} declares strokeCount=${asset.strokeCount} but has ${asset.strokes.length} stroke records`,
        ).toBe(asset.strokeCount);
      }
    });

    it('every asset passes the stroke-data validator', () => {
      for (const { entry, asset } of entries) {
        const result = validateStrokeAsset(asset, entry.path);
        expect(
          result.valid,
          `${entry.glyph} ${entry.path} failed validation: ${JSON.stringify(result.issues)}`,
        ).toBe(true);
      }
    });

    it('every asset renders in the preview tool', () => {
      for (const { entry, asset } of entries) {
        const preview = renderStrokePreview(asset);
        expect(preview, `${entry.glyph} ${entry.path} preview header`).toContain(
          `Character: ${entry.glyph}`,
        );
        expect(preview, `${entry.glyph} ${entry.path} preview must list strokes`).toContain(
          `Strokes: ${entry.strokeCount}`,
        );
      }
    });

    it('no duplicate logical character identity in the stroke index', () => {
      const seen = new Map<string, string>();
      for (const entry of index.characters) {
        const key = identityKey(lang, entry.scriptVariant, entry.unicodeSequence);
        expect(seen.has(key), `duplicate identity ${key}: ${seen.get(key)} and ${entry.path}`).toBe(
          false,
        );
        seen.set(key, entry.path);
      }
    });

    it('character metadata stroke counts agree with their stroke sets', () => {
      const strokeByIdentity = new Map<string, { entry: SeedIndexEntry; asset: SeedAsset }>();
      for (const { entry, asset } of entries) {
        strokeByIdentity.set(identityKey(lang, entry.scriptVariant, entry.unicodeSequence), {
          entry,
          asset,
        });
      }

      let compared = 0;
      for (const character of dataset.characters) {
        const key = identityKey(lang, dataset.charScript, character.unicodeSequence);
        const match = strokeByIdentity.get(key);
        if (!match) continue; // character has no stroke set in this seed subset
        compared += 1;
        expect(
          character.strokeCount,
          `${lang} ${character.glyph} metadata strokeCount=${character.strokeCount} but index=${match.entry.strokeCount}`,
        ).toBe(match.entry.strokeCount);
        expect(
          match.asset.strokeCount,
          `${lang} ${character.glyph} ${match.entry.path} asset strokeCount=${match.asset.strokeCount} but metadata=${character.strokeCount}`,
        ).toBe(character.strokeCount);
        expect(
          match.asset.strokes.length,
          `${lang} ${character.glyph} ${match.entry.path} stroke records=${match.asset.strokes.length} but metadata=${character.strokeCount}`,
        ).toBe(character.strokeCount);
      }
      expect(compared, `${lang} character metadata overlapped no stroke sets`).toBeGreaterThan(0);
    });

    it('character metadata has no duplicate logical identity', () => {
      const seen = new Set<string>();
      for (const character of dataset.characters) {
        const key = identityKey(lang, dataset.charScript, character.unicodeSequence);
        expect(seen.has(key), `duplicate character metadata identity ${key}`).toBe(false);
        seen.add(key);
      }
    });

    it('character glyphs agree with their unicode sequence', () => {
      for (const character of dataset.characters) {
        expect(
          codePointCount(character.glyph),
          `${lang} ${character.glyph} must be exactly one code point`,
        ).toBe(1);
        expect(
          unicodeOf(character.glyph),
          `${lang} ${character.glyph} declared unicode=${character.unicodeSequence}`,
        ).toBe(character.unicodeSequence.toUpperCase());
      }
    });

    it('character metadata provides stroke count, meaning and readings', () => {
      for (const character of dataset.characters) {
        expect(character.strokeCount, `${lang} ${character.glyph} strokeCount`).toBeGreaterThan(0);
        expect(
          character.meaningSummary.trim(),
          `${lang} ${character.glyph} meaningSummary`,
        ).not.toBe('');
        expect(character.meanings.length, `${lang} ${character.glyph} meanings`).toBeGreaterThan(0);
        expect(character.readings.length, `${lang} ${character.glyph} readings`).toBeGreaterThan(0);
      }
    });

    it('readings use a reading_type valid for the language', () => {
      for (const character of dataset.characters) {
        for (const reading of character.readings) {
          expect(
            READING_TYPES[lang].has(reading.type),
            `${lang} ${character.glyph} reading ${JSON.stringify(reading.reading)} has reading_type=${reading.type}` +
              ` (expected ${[...READING_TYPES[lang]].join('/')})`,
          ).toBe(true);
          expect(
            FORBIDDEN_READING_TYPES[lang].has(reading.type),
            `${lang} ${character.glyph} reading ${JSON.stringify(reading.reading)} uses reading_type=${reading.type} that belongs to another language`,
          ).toBe(false);
        }
      }
    });

    it('readings are non-empty with unique contiguous sort orders', () => {
      for (const character of dataset.characters) {
        const orders = character.readings.map((r) => r.sortOrder).sort((a, b) => a - b);
        expect(
          new Set(orders).size,
          `${lang} ${character.glyph} has duplicate reading sortOrder values`,
        ).toBe(orders.length);
        orders.forEach((value, i) => {
          expect(
            value,
            `${lang} ${character.glyph} reading sortOrder must be contiguous from 0`,
          ).toBe(i);
        });
        for (const reading of character.readings) {
          expect(
            reading.reading.trim(),
            `${lang} ${character.glyph} has an empty reading`,
          ).not.toBe('');
        }
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Cross-dataset invariants
// ---------------------------------------------------------------------------

describe('PRD 28.7 content quality — cross-dataset invariants', () => {
  it('characterIds are globally unique across all seed assets', () => {
    const seen = new Map<string, string>();
    for (const dataset of DATASETS) {
      const index = loadIndex(dataset.dir);
      for (const entry of index.characters) {
        const previous = seen.get(entry.characterId);
        expect(
          previous,
          `characterId ${entry.characterId} reused by ${previous} and ${dataset.lang}:${entry.path}`,
        ).toBeUndefined();
        seen.set(entry.characterId, `${dataset.lang}:${entry.path}`);
      }
    }
  });
});
