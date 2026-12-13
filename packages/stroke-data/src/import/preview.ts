/**
 * Preview asset generation (PRD sections 21.3 step H, 21.5).
 * Produces a checksummed JSON payload and the immutable versioned path:
 * strokes/{scriptVariant}/{characterId}/{datasetVersion}/{checksum}.json
 */

import { createHash } from 'node:crypto';
import type {
  DatasetProvenance,
  NormalizedRecord,
  PreviewAsset,
} from './types';

/**
 * Compute a deterministic content checksum for an arbitrary JSON-serializable value.
 * Returns "sha256:<hex>".
 */
export function computeChecksum(value: unknown): string {
  const json = stableStringify(value);
  const digest = createHash('sha256').update(json, 'utf8').digest('hex');
  return `sha256:${digest}`;
}

/**
 * Deterministic JSON serialization: object keys are sorted recursively so
 * checksums do not depend on property insertion order.
 */
export function stableStringify(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const out: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      out[k] = sortValue(v);
    }
    return out;
  }
  return value;
}

/**
 * Build the immutable relative asset path (PRD 21.5).
 * strokes/{scriptVariant}/{characterId}/{datasetVersion}/{checksum}.json
 */
export function buildAssetPath(
  scriptVariant: string,
  characterId: string,
  datasetVersion: string,
  checksum: string,
): string {
  return `strokes/${scriptVariant}/${characterId}/${datasetVersion}/${checksum}.json`;
}

/** Input accepted by generatePreviewAsset. */
export interface PreviewAssetInput {
  characterId: string;
  scriptVariant: string;
  writingStandard: string;
  datasetVersion: string;
  coordinateSystem: { width: number; height: number };
  strokeCount: number;
  strokes: NormalizedRecord['strokes'];
  provenance: DatasetProvenance;
}

/**
 * Generate a preview asset with checksum and versioned asset path.
 * The checksum covers the stroke payload (not the provenance block) so that
 * re-importing the same geometry with refreshed license text does not change
 * the content address.
 */
export function generatePreviewAsset(input: PreviewAssetInput): PreviewAsset {
  const payload = {
    characterId: input.characterId,
    scriptVariant: input.scriptVariant,
    writingStandard: input.writingStandard,
    datasetVersion: input.datasetVersion,
    coordinateSystem: input.coordinateSystem,
    strokeCount: input.strokeCount,
    strokes: input.strokes,
  };

  const checksum = computeChecksum(payload);
  const assetPath = buildAssetPath(
    input.scriptVariant,
    input.characterId,
    input.datasetVersion,
    checksum,
  );

  return {
    ...payload,
    checksum,
    assetPath,
    provenance: input.provenance,
  } as PreviewAsset;
}
