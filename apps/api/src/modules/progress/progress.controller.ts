import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type {
  CharacterProgress,
  ListCharacterProgressQuery,
  LessonCompletion,
  PageMeta,
  ProgressSummary,
  SyncProgressRequest,
  SyncProgressResponse,
  TrackProgress,
} from '@kanjihanzi/shared';
import { ProgressService } from './progress.service';
import { SessionAuthGuard } from '../auth/session-auth.guard';

/**
 * Progress controller (PRD section 20.7).
 * - GET  /progress/summary      dashboard counters per language
 * - GET  /progress/tracks/:id   per-track progress
 * - GET  /progress/characters   character progress list
 * - GET  /progress/lessons      lesson completion list
 * - POST /progress/sync         guest merge (PRD 23.2–23.3)
 */
@ApiTags('progress')
@Controller('progress')
@UseGuards(SessionAuthGuard)
@ApiBearerAuth()
export class ProgressController {
  constructor(private readonly progressService: ProgressService) {}

  /**
   * GET /progress/summary
   * Separate ja/zh aggregates plus due-review count (PRD 20.7).
   */
  @Get('summary')
  @ApiOperation({ summary: 'Dashboard progress summary' })
  @ApiResponse({ status: 200, description: 'Per-language counters + reviewDue' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async getSummary(
    @Req() req: { user: { id: string } },
  ): Promise<{ data: ProgressSummary }> {
    return this.progressService.getSummary(req.user.id);
  }

  /**
   * GET /progress/tracks/:id
   * Lesson and character progress scoped to one learning track.
   */
  @Get('tracks/:id')
  @ApiOperation({ summary: 'Progress for a learning track' })
  @ApiParam({ name: 'id', description: 'Track UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Track progress counters' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 404, description: 'Track not found' })
  async getTrackProgress(
    @Req() req: { user: { id: string } },
    @Param('id') id: string,
  ): Promise<{ data: TrackProgress }> {
    return this.progressService.getTrackProgress(req.user.id, id);
  }

  /**
   * GET /progress/characters
   * Cursor-paginated character progress with optional status/language filters.
   */
  @Get('characters')
  @ApiOperation({ summary: 'List character progress for the signed-in user' })
  @ApiQuery({ name: 'status', required: false, description: 'NEW|LEARNING|REVIEW|MASTERED' })
  @ApiQuery({ name: 'language', required: false, description: 'ja or zh' })
  @ApiQuery({ name: 'limit', required: false, description: 'Page size (default 20, max 100)' })
  @ApiQuery({ name: 'cursor', required: false, description: 'Opaque cursor' })
  @ApiResponse({ status: 200, description: 'Paginated character progress' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async listCharacters(
    @Req() req: { user: { id: string } },
    @Query('status') status?: string,
    @Query('language') language?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ): Promise<{ data: CharacterProgress[]; page: PageMeta }> {
    const query: ListCharacterProgressQuery = {
      ...(status ? { status: status as ListCharacterProgressQuery['status'] } : {}),
      ...(language ? { language: language as ListCharacterProgressQuery['language'] } : {}),
      ...(limit ? { limit: Number(limit) } : {}),
      ...(cursor ? { cursor } : {}),
    };
    return this.progressService.listCharacters(req.user.id, query);
  }

  /**
   * GET /progress/lessons
   * Published lessons with the caller's completion state.
   */
  @Get('lessons')
  @ApiOperation({ summary: 'Lesson completion list for the signed-in user' })
  @ApiResponse({ status: 200, description: 'Lessons with completed flags' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async listLessons(
    @Req() req: { user: { id: string } },
  ): Promise<{ data: LessonCompletion[] }> {
    return this.progressService.listLessons(req.user.id);
  }

  /**
   * POST /progress/sync
   * Import a bounded guest batch with stable recordId dedup (PRD 23.2–23.3).
   */
  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Merge guest progress into the account' })
  @ApiResponse({ status: 200, description: 'Merge result with canonical state' })
  @ApiResponse({ status: 400, description: 'Empty/invalid batch or unknown character' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async sync(
    @Req() req: { user: { id: string } },
    @Body() body: SyncProgressRequest,
  ): Promise<{ data: SyncProgressResponse }> {
    return this.progressService.sync(req.user.id, body);
  }
}
