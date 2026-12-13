import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  LanguageCode,
  LevelSummary,
  TrackDetail,
  TrackSummary,
} from '@kanjihanzi/shared';
import { PrismaService } from '../../prisma/prisma.service';

/** Prisma row shape for a track with its language and ordered levels. */
type TrackWithRelations = Awaited<
  ReturnType<PrismaService['learningTrack']['findUnique']>
> & {
  language: { code: string };
  levels: Array<{
    id: string;
    code: string;
    name: string;
    sortOrder: number;
    description: string | null;
  }>;
};

/**
 * Learning tracks service (PRD sections 18.3, 20.3).
 * Public curriculum endpoints: list, detail and level listing.
 */
@Injectable()
export class LearningTracksService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List tracks, optionally filtered by language (PRD 20.3).
   * Each track embeds its levels ordered by sort_order.
   */
  async findAll(language?: LanguageCode): Promise<TrackSummary[]> {
    const tracks = await this.prisma.learningTrack.findMany({
      where: language ? { language: { code: language } } : undefined,
      select: {
        id: true,
        code: true,
        name: true,
        language: { select: { code: true } },
        levels: {
          orderBy: { sortOrder: 'asc' },
          select: { code: true, name: true },
        },
      },
      orderBy: { code: 'asc' },
    });

    return tracks.map((track) => ({
      id: track.id,
      code: track.code,
      name: track.name,
      language: track.language.code as LanguageCode,
      levels: track.levels,
    }));
  }

  /** Track detail including metadata and ordered level references (PRD 20.3). */
  async findById(id: string): Promise<TrackDetail> {
    const track = (await this.prisma.learningTrack.findUnique({
      where: { id },
      include: {
        language: { select: { code: true } },
        levels: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            code: true,
            name: true,
            sortOrder: true,
            description: true,
          },
        },
      },
    })) as TrackWithRelations | null;

    if (!track) {
      throw new NotFoundException({
        code: 'TRACK_NOT_FOUND',
        message: 'Learning track not found',
      });
    }

    return {
      id: track.id,
      code: track.code,
      name: track.name,
      language: track.language.code as LanguageCode,
      levels: track.levels.map((level) => ({
        code: level.code,
        name: level.name,
      })),
      curriculumVersion: track.curriculumVersion,
      description: track.description ?? undefined,
      status: track.status,
    };
  }

  /** Levels of a track ordered by sort_order (PRD 19.2, 20.3). */
  async findLevels(trackId: string): Promise<LevelSummary[]> {
    const track = await this.prisma.learningTrack.findUnique({
      where: { id: trackId },
      select: { id: true },
    });

    if (!track) {
      throw new NotFoundException({
        code: 'TRACK_NOT_FOUND',
        message: 'Learning track not found',
      });
    }

    const levels = await this.prisma.learningLevel.findMany({
      where: { trackId },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        trackId: true,
        code: true,
        name: true,
        sortOrder: true,
        description: true,
      },
    });

    return levels.map((level) => ({
      id: level.id,
      trackId: level.trackId,
      code: level.code,
      name: level.name,
      sortOrder: level.sortOrder,
      description: level.description ?? undefined,
    }));
  }
}
