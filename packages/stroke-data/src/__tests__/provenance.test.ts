import { describe, it, expect, beforeEach } from 'vitest';
import {
  createProvenance,
  validateProvenance,
  ProvenanceRegistry,
  loadProvenanceFromManifest,
} from '../provenance';

describe('createProvenance', () => {
  it('creates provenance with all fields', () => {
    const result = createProvenance({
      name: 'KanjiVG',
      sourceUrl: 'https://kanjivg.tagaini.net',
      licenseName: 'CC BY-SA 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
      copyrightNotice: '(c) KanjiVG contributors',
      version: '2026-01',
      importedAt: '2026-12-12T00:00:00.000Z',
    });

    expect(result.name).toBe('KanjiVG');
    expect(result.sourceUrl).toBe('https://kanjivg.tagaini.net');
    expect(result.licenseName).toBe('CC BY-SA 3.0');
    expect(result.licenseUrl).toBe('https://creativecommons.org/licenses/by-sa/3.0/');
    expect(result.copyrightNotice).toBe('(c) KanjiVG contributors');
    expect(result.version).toBe('2026-01');
    expect(result.importedAt).toBe('2026-12-12T00:00:00.000Z');
  });

  it('defaults optional fields to empty strings', () => {
    const result = createProvenance({
      name: 'Test',
      sourceUrl: '',
      licenseName: 'MIT',
      version: '1.0',
    });

    expect(result.licenseUrl).toBe('');
    expect(result.copyrightNotice).toBe('');
  });

  it('defaults importedAt to current time', () => {
    const before = new Date().toISOString();
    const result = createProvenance({
      name: 'Test',
      sourceUrl: '',
      licenseName: 'MIT',
      version: '1.0',
    });
    const after = new Date().toISOString();

    expect(result.importedAt >= before).toBe(true);
    expect(result.importedAt <= after).toBe(true);
  });
});

describe('validateProvenance', () => {
  it('returns no issues for valid provenance', () => {
    const provenance = createProvenance({
      name: 'Test',
      sourceUrl: 'https://example.com',
      licenseName: 'MIT',
      version: '1.0',
    });
    expect(validateProvenance(provenance)).toHaveLength(0);
  });

  it('detects missing name', () => {
    const provenance = createProvenance({
      name: '',
      sourceUrl: '',
      licenseName: 'MIT',
      version: '1.0',
    });
    const issues = validateProvenance(provenance);
    expect(issues.some((i) => i.includes('name'))).toBe(true);
  });

  it('detects missing license name', () => {
    const provenance = createProvenance({
      name: 'Test',
      sourceUrl: '',
      licenseName: '',
      version: '1.0',
    });
    const issues = validateProvenance(provenance);
    expect(issues.some((i) => i.includes('licenseName'))).toBe(true);
  });

  it('detects missing version', () => {
    const provenance = createProvenance({
      name: 'Test',
      sourceUrl: '',
      licenseName: 'MIT',
      version: '',
    });
    const issues = validateProvenance(provenance);
    expect(issues.some((i) => i.includes('version'))).toBe(true);
  });
});

describe('ProvenanceRegistry', () => {
  let registry: ProvenanceRegistry;

  beforeEach(() => {
    registry = new ProvenanceRegistry();
  });

  it('registers and retrieves provenance', () => {
    const provenance = createProvenance({
      name: 'KanjiVG',
      sourceUrl: '',
      licenseName: 'CC BY-SA 3.0',
      version: '2026-01',
    });

    registry.register(provenance);
    const retrieved = registry.get('KanjiVG', '2026-01');
    expect(retrieved).toEqual(provenance);
  });

  it('returns undefined for unknown entries', () => {
    expect(registry.get('Unknown', '1.0')).toBeUndefined();
  });

  it('lists all entries', () => {
    registry.register(
      createProvenance({
        name: 'A',
        sourceUrl: '',
        licenseName: 'MIT',
        version: '1.0',
      }),
    );
    registry.register(
      createProvenance({
        name: 'B',
        sourceUrl: '',
        licenseName: 'MIT',
        version: '2.0',
      }),
    );

    expect(registry.list()).toHaveLength(2);
  });

  it('clears all entries', () => {
    registry.register(
      createProvenance({
        name: 'A',
        sourceUrl: '',
        licenseName: 'MIT',
        version: '1.0',
      }),
    );
    registry.clear();
    expect(registry.list()).toHaveLength(0);
  });

  it('overwrites entry with same name+version', () => {
    registry.register(
      createProvenance({
        name: 'A',
        sourceUrl: 'url-1',
        licenseName: 'MIT',
        version: '1.0',
      }),
    );
    registry.register(
      createProvenance({
        name: 'A',
        sourceUrl: 'url-2',
        licenseName: 'MIT',
        version: '1.0',
      }),
    );

    expect(registry.list()).toHaveLength(1);
    expect(registry.get('A', '1.0')!.sourceUrl).toBe('url-2');
  });
});

describe('loadProvenanceFromManifest', () => {
  it('loads provenance from valid manifest', () => {
    const manifest = JSON.stringify({
      name: 'KanjiVG',
      sourceUrl: 'https://kanjivg.tagaini.net',
      licenseName: 'CC BY-SA 3.0',
      version: '2026-01',
    });

    const result = loadProvenanceFromManifest(manifest);
    expect(result.name).toBe('KanjiVG');
    expect(result.licenseName).toBe('CC BY-SA 3.0');
  });

  it('throws on missing required fields', () => {
    const manifest = JSON.stringify({ name: 'Test' });
    expect(() => loadProvenanceFromManifest(manifest)).toThrow(
      'must include name, version, and licenseName',
    );
  });

  it('throws on invalid JSON', () => {
    expect(() => loadProvenanceFromManifest('{invalid')).toThrow();
  });
});
