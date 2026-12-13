import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { LessonSummary, PaginatedApiSuccess } from '@kanjihanzi/shared';
import { LevelsService } from './levels.service';
import { ListLessonsQueryDto } from './dto/list-lessons.query';

/**
 * Levels controller (PRD section 20.3).
 * - GET /levels/:id/lessons: published lessons of a level (cursor paginated)
 */
@ApiTags('levels')
@Controller('levels')
export class LevelsController {
  constructor(private readonly levelsService: LevelsService) {}

  /**
   * GET /levels/:id/lessons
   * Published lessons of a level, ordered by sort_order, cursor paginated.
   */
  @Get(':id/lessons')
  @ApiOperation({ summary: 'List published lessons of a level' })
  @ApiParam({ name: 'id', description: 'Level UUID', format: 'uuid' })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Page size (default 20, max 100)',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Opaque cursor for pagination',
  })
  @ApiResponse({ status: 200, description: 'Lessons retrieved' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Level not found' })
  async findLessons(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListLessonsQueryDto,
  ): Promise<PaginatedApiSuccess<LessonSummary>> {
    return this.levelsService.findLessons(id, query);
  }
}
