import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import type {
  ImportStrokeDataRequest,
  ValidateStrokeDataResponse,
  PublishStrokeDataResponse,
  StrokeDataResponse,
  StrokeCoordinateSystem,
  StrokeQualityStatus,
  ScriptVariant,
  ReferenceStroke,
} from '@kanjihanzi/shared';
import { StrokeDataRepository } from './stroke-data.repository';
import { StrokeDataValidator } from './stroke-data.validator';

/**
 * Stroke data service (PRD sections 18.3, 20.5, 20.9, 21.4).
 * Handles import, validation, publishing and retrieval of stroke assets.
 */
@Injectable()
export class StrokeDataService {
  private readonly logger = new Logger(StrokeDataService.name);

  constructor(
    private repository: StrokeDataRepository,
    private validator: StrokeDataValidator,
  ) {}

  /**
   * Import stroke dataset (PRD section 20.9, 21.3).
   * Creates dataset source if needed, stores stroke set as UNVERIFIED.
   */
  async importStrokeData(data: ImportStrokeDataRequest) {
    // Verify character exists
    const characterExists = await this.repository.characterExists(data.characterId);
    if (!characterExists) {
      throw new NotFoundException('Character not found');
    }

    // Create or find dataset source
    const source = await this.repository.findOrCreateSource({
      name: data.source.name,
      sourceUrl: data.source.url || '',
      licenseName: data.source.license || 'Unknown',
      licenseUrl: '',
      copyrightNotice: data.source.notes || '',
      version: data.datasetVersion,
    });

    // Generate asset key (PRD 21.5)
    const assetKey = this.generateAssetKey(
      data.scriptVariant,
      data.characterId,
      data.datasetVersion,
    );

    // Generate checksum from stroke data
    const checksum = this.generateChecksum(data.strokes);

    // Create stroke set record
    const strokeSet = await this.repository.createStrokeSet({
      characterId: data.characterId,
      sourceId: source.id,
      writingStandard: data.writingStandard,
      datasetVersion: data.datasetVersion,
      strokeCount: data.strokeCount,
      coordinateSystem: data.coordinateSystem,
      strokes: data.strokes as unknown as object[],
      assetKey,
      checksum,
      directionVerified: data.strokes.every((s) => s.directionVerified),
    });

    this.logger.log(`Imported stroke set ${strokeSet.id} for character ${data.characterId}`);

    return {
      strokeSetId: strokeSet.id,
      assetKey: strokeSet.assetKey,
      checksum: strokeSet.checksum,
      qualityStatus: strokeSet.qualityStatus,
    };
  }

  /**
   * Validate stroke data (PRD section 20.9, 21.4).
   * Runs all quality checks and returns issues.
   */
  async validateStrokeData(strokeSetId: string): Promise<ValidateStrokeDataResponse> {
    const strokeSet = await this.repository.findStrokeSetById(strokeSetId);
    if (!strokeSet) {
      throw new NotFoundException('Stroke set not found');
    }

    // Get character's expected stroke count
    const expectedStrokeCount = await this.repository.getCharacterStrokeCount(
      strokeSet.characterId,
    );

    if (!expectedStrokeCount) {
      throw new NotFoundException('Character not found');
    }

    // Run validation checks using persisted strokes
    const issues = this.validator.validate(
      expectedStrokeCount,
      strokeSet.coordinateSystem as unknown as StrokeCoordinateSystem,
      strokeSet.strokes as unknown as ReferenceStroke[],
      strokeSet.directionVerified,
    );

    // Update status based on validation
    if (issues.length === 0) {
      await this.repository.updateQualityStatus(strokeSetId, 'REVIEWED');
    }

    return {
      strokeSetId,
      valid: issues.length === 0,
      issues,
    };
  }

  /**
   * Publish stroke data (PRD section 20.9, 21.5).
   * Sets status to VERIFIED, supersedes old versions, makes immutable.
   */
  async publishStrokeData(strokeSetId: string): Promise<PublishStrokeDataResponse> {
    const strokeSet = await this.repository.findStrokeSetById(strokeSetId);
    if (!strokeSet) {
      throw new NotFoundException('Stroke set not found');
    }

    // Can only publish REVIEWED or VERIFIED assets
    if (strokeSet.qualityStatus !== 'REVIEWED' && strokeSet.qualityStatus !== 'VERIFIED') {
      throw new BadRequestException('Stroke set must be REVIEWED or VERIFIED before publishing');
    }

    // Set to VERIFIED (published)
    await this.repository.updateQualityStatus(strokeSetId, 'VERIFIED');

    // Supersede old versions for this character
    await this.repository.supersedeOldVersions(strokeSet.characterId, strokeSetId);

    this.logger.log(`Published stroke set ${strokeSetId}`);

    return {
      strokeSetId,
      datasetVersion: strokeSet.datasetVersion,
      publishedAt: new Date().toISOString(),
    };
  }

  /**
   * Get published stroke data for a character (PRD section 20.5).
   * Returns the latest VERIFIED version.
   *
   * `requestOrigin` is the scheme://host the client used to reach this API
   * (e.g. "http://localhost:4000"); it is used to build absolute asset URLs
   * when PUBLIC_ASSET_BASE_URL is not configured.
   */
  /**
   * Resolve the character's scriptVariant then return published stroke data.
   */
  async getPublishedStrokeDataForCharacter(
    characterId: string,
    requestOrigin?: string,
  ): Promise<StrokeDataResponse | null> {
    const character = await this.repository.findCharacterScriptVariant(characterId);
    if (!character) {
      return null;
    }
    return this.getPublishedStrokeData(
      characterId,
      character.scriptVariant as string,
      requestOrigin,
    );
  }

  async getPublishedStrokeData(
    characterId: string,
    scriptVariant: string,
    requestOrigin?: string,
  ): Promise<StrokeDataResponse | null> {
    const strokeSet = await this.repository.findPublishedStrokeSet(characterId, scriptVariant);

    if (!strokeSet) {
      return null;
    }

    // Generate public asset URL (PRD 21.5)
    const assetUrl = this.generatePublicAssetUrl(strokeSet, requestOrigin);

    return {
      characterId: strokeSet.characterId,
      scriptVariant: strokeSet.character.scriptVariant as ScriptVariant,
      writingStandard: strokeSet.writingStandard,
      datasetVersion: strokeSet.datasetVersion,
      strokeCount: strokeSet.strokeCount,
      directionVerified: strokeSet.directionVerified,
      qualityStatus: strokeSet.qualityStatus as StrokeQualityStatus,
      coordinateSystem: strokeSet.coordinateSystem as unknown as StrokeCoordinateSystem,
      assetUrl,
      checksum: strokeSet.checksum,
      // Provenance badge on the practice surface (source · version · status).
      sourceName: strokeSet.source?.name,
    };
  }

  /**
   * Generate immutable asset key (PRD section 21.5).
   */
  private generateAssetKey(
    scriptVariant: string,
    characterId: string,
    datasetVersion: string,
  ): string {
    return `/strokes/${scriptVariant}/${characterId}/${datasetVersion}`;
  }

  /**
   * Generate the public URL for an immutable stroke asset (PRD 21.5, 26.4).
   *
   * Assets are served by StrokeAssetController at
   * `GET /api/v1/strokes/<assetKey>` (the `api/v1` global prefix plus the
   * `strokes` controller). `assetKey` is stored either seed-style as a
   * relative path (`JAPANESE_KANJI/<id>/<version>/<checksum>.json`) or
   * import-style with a leading `/strokes/`, so the leading prefix is
   * normalized away before it is appended to the base.
   *
   * Base URL resolution, in order:
   * 1. `PUBLIC_ASSET_BASE_URL` — deployment-configured public origin for
   *    stroke assets (CDN or API), e.g. `https://cdn.example.com` or
   *    `https://api.example.com/api/v1`. Accepts a trailing `/strokes`.
   * 2. The request origin — scheme and host the client used to reach this
   *    API, plus the `api/v1` global prefix.
   * 3. `API_PUBLIC_URL` — legacy/CI base URL (already includes `/api/v1`).
   * 4. A root-relative path — last resort for callers without request
   *    context; the web client re-bases it on the API origin.
   */
  private generatePublicAssetUrl(
    strokeSet: { assetKey?: string | null },
    requestOrigin?: string,
  ): string {
    const path = `/strokes/${this.normalizeAssetKey(strokeSet.assetKey)}`;

    const configured = (process.env.PUBLIC_ASSET_BASE_URL || '').trim();
    if (configured) {
      const base = configured.replace(/\/+$/, '').replace(/\/strokes$/, '');
      return `${base}${path}`;
    }

    const origin = (requestOrigin || '').replace(/\/+$/, '');
    if (origin) {
      return `${origin}/api/v1${path}`;
    }

    const legacyBase = (process.env.API_PUBLIC_URL || '').trim().replace(/\/+$/, '');
    if (legacyBase) {
      return `${legacyBase}${path}`;
    }

    return `/api/v1${path}`;
  }

  /**
   * Strip a leading `/` and optional `strokes/` segment from an asset key so
   * both seed-style and import-style keys resolve to the StrokeAssetController
   * route (`GET /api/v1/strokes/<key>`).
   */
  private normalizeAssetKey(assetKey: string | null | undefined): string {
    return (assetKey || '').replace(/^\/+/, '').replace(/^strokes\//, '');
  }

  /**
   * Generate checksum from stroke data.
   */
  private generateChecksum(strokes: ReferenceStroke[]): string {
    const hash = createHash('sha256');
    hash.update(JSON.stringify(strokes));
    return `sha256:${hash.digest('hex').substring(0, 16)}`;
  }
}
