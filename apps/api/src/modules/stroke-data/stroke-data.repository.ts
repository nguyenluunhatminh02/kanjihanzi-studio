import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { QualityStatus, ScriptVariant } from '@prisma/client';

/**
 * Repository for stroke data persistence (PRD section 19.2).
 * Encapsulates all database operations for DatasetSource and CharacterStrokeSet.
 */
@Injectable()
export class StrokeDataRepository {
  constructor(private prisma: PrismaService) {}

  /**
   * Find or create a dataset source by name and version.
   * DatasetSource has no compound unique on (name, version), so we look up
   * manually and create when missing.
   */
  async findOrCreateSource(data: {
    name: string;
    sourceUrl: string;
    licenseName: string;
    licenseUrl: string;
    copyrightNotice: string;
    version: string;
  }) {
    const existing = await this.prisma.datasetSource.findFirst({
      where: { name: data.name, version: data.version },
    });
    if (existing) return existing;
    return this.prisma.datasetSource.create({ data });
  }

  /**
   * Create a new stroke set record with UNVERIFIED status.
   */
  async createStrokeSet(data: {
    characterId: string;
    sourceId: string;
    writingStandard: string;
    datasetVersion: string;
    strokeCount: number;
    coordinateSystem: object;
    strokes: object[];
    assetKey: string;
    checksum: string;
    directionVerified: boolean;
  }) {
    return this.prisma.characterStrokeSet.create({
      data: {
        ...data,
        qualityStatus: 'UNVERIFIED',
      },
    });
  }

  /**
   * Find stroke set by ID.
   */
  async findStrokeSetById(id: string) {
    return this.prisma.characterStrokeSet.findUnique({
      where: { id },
      include: {
        character: true,
        source: true,
      },
    });
  }

  /**
   * Find published stroke set for a character.
   * Returns the latest VERIFIED version for the given script variant.
   */
  async findCharacterScriptVariant(characterId: string) {
    return this.prisma.character.findUnique({
      where: { id: characterId },
      select: { scriptVariant: true },
    });
  }

  async findPublishedStrokeSet(characterId: string, scriptVariant: string) {
    return this.prisma.characterStrokeSet.findFirst({
      where: {
        characterId,
        character: {
          scriptVariant: scriptVariant as ScriptVariant,
        },
        qualityStatus: 'VERIFIED',
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        character: true,
        source: true,
      },
    });
  }

  /**
   * Update stroke set quality status.
   */
  async updateQualityStatus(id: string, status: QualityStatus) {
    return this.prisma.characterStrokeSet.update({
      where: { id },
      data: { qualityStatus: status },
    });
  }

  /**
   * Supersede old published versions for a character.
   * Sets all other VERIFIED versions to REVIEWED.
   */
  async supersedeOldVersions(characterId: string, excludeId: string) {
    return this.prisma.characterStrokeSet.updateMany({
      where: {
        characterId,
        qualityStatus: 'VERIFIED',
        id: { not: excludeId },
      },
      data: {
        qualityStatus: 'REVIEWED',
      },
    });
  }

  /**
   * Check if character exists.
   */
  async characterExists(characterId: string) {
    const character = await this.prisma.character.findUnique({
      where: { id: characterId },
    });
    return !!character;
  }

  /**
   * Get character stroke count for validation.
   */
  async getCharacterStrokeCount(characterId: string) {
    const character = await this.prisma.character.findUnique({
      where: { id: characterId },
      select: { strokeCount: true },
    });
    return character?.strokeCount;
  }
}
