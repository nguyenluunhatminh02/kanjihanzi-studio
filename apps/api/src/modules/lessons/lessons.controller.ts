import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { CompleteLessonResponse } from '@kanjihanzi/shared';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { LessonsService } from './lessons.service';

/**
 * Lessons completion controller (PRD section 20.3).
 * - POST /lessons/:id/complete: mark lesson complete (auth required)
 *
 * GET /lessons/:id stays in the levels module (lessons are child content
 * of levels); this module owns the write-side completion route.
 */
@ApiTags('lessons')
@Controller('lessons')
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) {}

  /**
   * POST /lessons/:id/complete
   * Mark a published lesson complete for the signed-in user.
   * Idempotent: repeating the call returns the original completedAt.
   */
  @Post(':id/complete')
  @UseGuards(SessionAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a lesson complete (idempotent)' })
  @ApiParam({ name: 'id', description: 'Lesson UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Lesson completion recorded' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Lesson not found or not published' })
  async complete(
    @Req() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ data: CompleteLessonResponse }> {
    return { data: await this.lessonsService.completeLesson(req.user.id, id) };
  }
}
