/**
 * Asset writer (PRD section 21.5).
 * Writes preview assets to the versioned path under a root directory.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { NormalizedRecord, PreviewAsset, WriteResult } from './types';
import type { DatasetProvenance } from './types';
import { generatePreviewAsset } from './preview';

/**
 * Generate a preview asset for a normalized record and write it to disk.
 *
 * The file is written to:
 *   {outputRoot}/strokes/{scriptVariant}/{characterId}/{datasetVersion}/{checksum}.json
 *
 * Returns the relative assetPath, absolute filesystem path, and checksum.
 * `assetPath` is the absolute filesystem path so callers can verify existence
 * directly; the relative key is available via `preview.assetPath`.
 */
export async function writePreviewAsset(
  record: NormalizedRecord,
  outputRoot: string,
  provenance?: DatasetProvenance,
): Promise<WriteResult & { preview: PreviewAsset }> {
  const provenanceBlock: DatasetProvenance = provenance ?? {
    name: 'unknown',
    sourceUrl: '',
    licenseName: 'unknown',
    licenseUrl: '',
    copyrightNotice: '',
    version: record.datasetVersion,
    importedAt: new Date().toISOString(),
  };

  const preview = generatePreviewAsset({
    characterId: record.identity.characterId,
    scriptVariant: record.identity.scriptVariant,
    writingStandard: record.identity.writingStandard,
    datasetVersion: record.datasetVersion,
    coordinateSystem: record.coordinateSystem,
    strokeCount: record.strokeCount,
    strokes: record.strokes,
    provenance: provenanceBlock,
  });

  const absolutePath = path.join(outputRoot, preview.assetPath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(preview, null, 2)}\n`, 'utf8');

  return {
    assetPath: absolutePath,
    checksum: preview.checksum,
    absolutePath,
    preview,
  };
}
