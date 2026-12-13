import { describe, it, expect } from 'vitest';
import { parseKanjiVGXml } from '../import/adapters/kanjivg-xml';

describe('parseKanjiVGXml', () => {
  const validXml = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 109 109">
  <g id="kvg:StrokePaths_65e5" kvg:element="日">
    <g id="kvg:65e5-s1" kvg:type="㇐">
      <path id="kvg:65e5-s1-1" kvg:type="㇐" d="M18,32.5c1.6,1,4.8,0.6,7.4-0.4"/>
    </g>
    <g id="kvg:65e5-s2" kvg:type="㇑">
      <path id="kvg:65e5-s2-1" kvg:type="㇑" d="M26.5,12.5c0.4,1.4,1.1,4,0.7,6.4"/>
    </g>
  </g>
</svg>`;

  it('parses valid KanjiVG XML', () => {
    const result = parseKanjiVGXml(validXml);
    expect(result.records).toHaveLength(1);
    expect(result.warnings).toHaveLength(0);
    const rec = result.records[0]!;
    expect(rec.identity.glyph).toBe('日');
    expect(rec.identity.languageCode).toBe('ja');
    expect(rec.identity.scriptVariant).toBe('JAPANESE_KANJI');
    expect(rec.strokes).toHaveLength(2);
    expect(rec.strokes[0]!.centerline.length).toBeGreaterThan(0);
  });

  it('throws on invalid XML', () => {
    expect(() => parseKanjiVGXml('not xml')).toThrow();
  });

  it('warns on missing viewBox', () => {
    const xml = `<svg xmlns="http://www.w3.org/2000/svg"><g id="kvg:StrokePaths_65e5" kvg:element="日"></g></svg>`;
    const result = parseKanjiVGXml(xml);
    expect(result.records).toHaveLength(1);
    expect(result.warnings.some((w) => w.includes('viewBox'))).toBe(true);
  });
});
