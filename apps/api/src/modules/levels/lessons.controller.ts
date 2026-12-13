import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { LessonDetail } from '@kanjihanzi/shared';
import { LevelsService } from './levels.service';

/**
 * Lessons controller (PRD section 20.3).
 * - GET /lessons/:id: published lesson detail with ordered characters
 *
 * Owned by the levels module: lessons are child content of levels and the
 * lessons module directory belongs to another workstream (PRD 18.2).
 */
@ApiTags('lessons')
@Controller('lessons')
export class LessonsController {
  constructor(private readonly levelsService: LevelsService) {}

  /**
   * GET /lessons/:id
   * Published lesson detail with characters ordered by lesson sort_order.
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get published lesson detail with characters' })
  @ApiParam({ name: 'id', description: 'Lesson UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Lesson retrieved' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ data: LessonDetail }> {
    return { data: await this.levelsService.findLessonDetail(id) };
  }
}
