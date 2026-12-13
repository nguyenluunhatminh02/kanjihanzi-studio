import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { LevelSummary, TrackDetail, TrackSummary } from '@kanjihanzi/shared';
import { LearningTracksService } from './learning-tracks.service';
import { ListTracksQueryDto } from './dto/list-tracks.query';

/**
 * Learning tracks controller (PRD section 20.3).
 * - GET /tracks: list tracks (optional language filter)
 * - GET /tracks/:id: track detail
 * - GET /tracks/:id/levels: ordered levels of a track
 */
@ApiTags('learning-tracks')
@Controller('tracks')
export class LearningTracksController {
  constructor(private readonly tracksService: LearningTracksService) {}

  /**
   * GET /tracks
   * List learning tracks, optionally filtered by language (ja | zh).
   */
  @Get()
  @ApiOperation({ summary: 'List learning tracks' })
  @ApiQuery({
    name: 'language',
    required: false,
    description: 'Filter by language code (ja, zh)',
    enum: ['ja', 'zh'],
  })
  @ApiResponse({ status: 200, description: 'Tracks retrieved' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async findAll(@Query() query: ListTracksQueryDto): Promise<{
    data: TrackSummary[];
  }> {
    return { data: await this.tracksService.findAll(query.language) };
  }

  /**
   * GET /tracks/:id
   * Track detail with embedded level references.
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get learning track detail' })
  @ApiParam({ name: 'id', description: 'Track UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Track retrieved' })
  @ApiResponse({ status: 404, description: 'Track not found' })
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ data: TrackDetail }> {
    return { data: await this.tracksService.findById(id) };
  }

  /**
   * GET /tracks/:id/levels
   * Ordered levels of a track (sort_order ascending).
   */
  @Get(':id/levels')
  @ApiOperation({ summary: 'List levels of a track' })
  @ApiParam({ name: 'id', description: 'Track UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Levels retrieved' })
  @ApiResponse({ status: 404, description: 'Track not found' })
  async findLevels(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ data: LevelSummary[] }> {
    return { data: await this.tracksService.findLevels(id) };
  }
}
