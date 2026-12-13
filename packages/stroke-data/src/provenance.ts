/**
 * Provenance registry for imported stroke datasets (PRD sections 21.2, 19.2).
 * Mirrors the dataset_sources table fields.
 */

/** Provenance fields required before importing any source (PRD 21.2). */
export interface DatasetProvenance {
  name: string;
  sourceUrl: string;
  licenseName: string;
  licenseUrl: string;
  copyrightNotice: string;
  version: string;
  importedAt: string;
}

/** Partial input accepted by createProvenance; optional fields default sensibly. */
export interface ProvenanceInput {
  name: string;
  sourceUrl?: string;
  licenseName: string;
  licenseUrl?: string;
  copyrightNotice?: string;
  version: string;
  importedAt?: string;
}

/**
 * Build a full provenance record from partial input.
 * Optional fields default to empty strings; importedAt defaults to now.
 */
export function createProvenance(input: ProvenanceInput): DatasetProvenance {
  return {
    name: input.name,
    sourceUrl: input.sourceUrl ?? '',
    licenseName: input.licenseName,
    licenseUrl: input.licenseUrl ?? '',
    copyrightNotice: input.copyrightNotice ?? '',
    version: input.version,
    importedAt: input.importedAt ?? new Date().toISOString(),
  };
}

/**
 * Validate provenance completeness (PRD 21.2).
 * Returns human-readable issue strings; empty array means complete.
 */
export function validateProvenance(provenance: DatasetProvenance): string[] {
  const issues: string[] = [];
  if (!provenance.name || provenance.name.trim() === '') {
    issues.push('provenance.name is required');
  }
  if (!provenance.licenseName || provenance.licenseName.trim() === '') {
    issues.push('provenance.licenseName is required');
  }
  if (!provenance.version || provenance.version.trim() === '') {
    issues.push('provenance.version is required');
  }
  return issues;
}

/**
 * In-memory registry of dataset provenance entries keyed by name+version.
 * Useful for import runs that touch multiple sources.
 */
export class ProvenanceRegistry {
  private readonly entries = new Map<string, DatasetProvenance>();

  private key(name: string, version: string): string {
    return `${name}::${version}`;
  }

  register(provenance: DatasetProvenance): void {
    this.entries.set(this.key(provenance.name, provenance.version), provenance);
  }

  get(name: string, version: string): DatasetProvenance | undefined {
    return this.entries.get(this.key(name, version));
  }

  list(): DatasetProvenance[] {
    return [...this.entries.values()];
  }

  clear(): void {
    this.entries.clear();
  }
}

/**
 * Load provenance from a JSON manifest string.
 * Required fields: name, version, licenseName (PRD 21.2).
 */
export function loadProvenanceFromManifest(manifest: string): DatasetProvenance {
  let parsed: unknown;
  try {
    parsed = JSON.parse(manifest);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid provenance manifest JSON: ${message}`, { cause: err });
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Provenance manifest must be a JSON object');
  }

  const obj = parsed as Record<string, unknown>;
  const name = typeof obj['name'] === 'string' ? obj['name'] : '';
  const version = typeof obj['version'] === 'string' ? obj['version'] : '';
  const licenseName =
    typeof obj['licenseName'] === 'string' ? obj['licenseName'] : '';

  if (name === '' || version === '' || licenseName === '') {
    throw new Error(
      'Provenance manifest must include name, version, and licenseName',
    );
  }

  return createProvenance({
    name,
    sourceUrl: typeof obj['sourceUrl'] === 'string' ? obj['sourceUrl'] : '',
    licenseName,
    licenseUrl: typeof obj['licenseUrl'] === 'string' ? obj['licenseUrl'] : '',
    copyrightNotice:
      typeof obj['copyrightNotice'] === 'string' ? obj['copyrightNotice'] : '',
    version,
    importedAt:
      typeof obj['importedAt'] === 'string'
        ? obj['importedAt']
        : new Date().toISOString(),
  });
}
