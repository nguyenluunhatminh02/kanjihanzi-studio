import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import type {
  AnalyzeSentenceResponse,
  CompleteSentencePracticeResponse,
  SentencePracticeCharacterDto,
  SentencePracticeProgress,
  SentencePracticeSessionDto,
  SentencePracticeSessionResponse,
} from '@kanjihanzi/shared';
import { SentencePracticeService } from './sentence-practice.service';
import { AnalyzeSentenceDto } from './dto/analyze-sentence.dto';
import { CompleteCharacterDto } from './dto/complete-character.dto';
import { OptionalSessionAuthGuard } from './optional-session-auth.guard';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { SentencePracticeRateLimitGuard } from './rate-limit.guard';
import { SentenceRateLimit } from './rate-limit.decorator';

/**
 * Sentence-to-Handwriting controller.
 * - POST /sentence-practice/analyze            (guests allowed, rate-limited)
 * - POST /sentence-practice/sessions           (optional create, guests allowed)
 * - GET  /sentence-practice/sessions/:id       (session + characters + progress)
 * - GET  /sentence-practice/sessions/:id/characters
 * - GET  /sentence-practice/sessions/:id/progress
 * - POST /sentence-practice/sessions/:id/characters/:pos/complete
 * - POST /sentence-practice/sessions/:id/sync  (auth required, adopt guest)
 * - DELETE /sentence-practice/sessions/:id    (owner or guest token)
 */
@ApiTags('sentence-practice')
@Controller('sentence-practice')
@UseGuards(SentencePracticeRateLimitGuard, OptionalSessionAuthGuard)
export class SentencePracticeController {
  constructor(private readonly service: SentencePracticeService) {}

  /**
   * POST /sentence-practice/analyze
   * Parse + resolve published characters; create a session in a transaction.
   * Guests are allowed (userId null).
   */
  @Post('analyze')
  @SentenceRateLimit(30, 60_000)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Analyze a sentence and create a practice session' })
  @ApiResponse({ status: 201, description: 'Session created with analyzed characters' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 429, description: 'Rate limited' })
  async analyze(
    @Req() req: { user?: { id: string } },
    @Body() dto: AnalyzeSentenceDto,
  ): Promise<{ data: AnalyzeSentenceResponse }> {
    return this.service.analyze(dto, req.user?.id ?? null);
  }

  /**
   * POST /sentence-practice/sessions
   * Optional session create — same analysis pipeline as analyze, returns
   * the full session payload (session + characters + attempts + progress).
   */
  @Post('sessions')
  @SentenceRateLimit(30, 60_000)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a sentence practice session (optional)' })
  @ApiResponse({ status: 201, description: 'Session created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async createSession(
    @Req() req: { user?: { id: string } },
    @Body() dto: AnalyzeSentenceDto,
  ): Promise<{ data: SentencePracticeSessionResponse }> {
    return this.service.createSession(dto, req.user?.id ?? null);
  }

  /** GET /sentence-practice/sessions/:sessionId — session + characters + attempts. */
  @Get('sessions/:sessionId')
  @ApiOperation({ summary: 'Get a practice session with characters and attempts' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Session detail' })
  @ApiResponse({ status: 403, description: 'Session belongs to another user or invalid guest token' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async getSession(
    @Req() req: { user?: { id: string }; headers: Record<string, string | string[] | undefined> },
    @Param('sessionId') sessionId: string,
  ): Promise<{ data: SentencePracticeSessionResponse }> {
    return this.service.getSession(sessionId, req.user?.id ?? null, guestTokenFrom(req));
  }

  /** GET /sentence-practice/sessions/:sessionId/characters — character list. */
  @Get('sessions/:sessionId/characters')
  @ApiOperation({ summary: 'List practice characters for a session' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Character rows ordered by position' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async listCharacters(
    @Req() req: { user?: { id: string }; headers: Record<string, string | string[] | undefined> },
    @Param('sessionId') sessionId: string,
  ): Promise<{ data: SentencePracticeCharacterDto[] }> {
    return this.service.listCharacters(sessionId, req.user?.id ?? null, guestTokenFrom(req));
  }

  /** GET /sentence-practice/sessions/:sessionId/progress — counters. */
  @Get('sessions/:sessionId/progress')
  @ApiOperation({ summary: 'Get practice progress counters' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: '{ completed, total, practiceable, percent }',
  })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async getProgress(
    @Req() req: { user?: { id: string }; headers: Record<string, string | string[] | undefined> },
    @Param('sessionId') sessionId: string,
  ): Promise<{ data: SentencePracticeProgress }> {
    return this.service.getProgress(sessionId, req.user?.id ?? null, guestTokenFrom(req));
  }

  /**
   * POST /sentence-practice/sessions/:sessionId/characters/:characterPosition/complete
   * Mark one character COMPLETED and record a SentencePracticeAttempt.
   * Ownership is enforced when session.userId is set; guest sessions require the guest token.
   */
  @Post('sessions/:sessionId/characters/:characterPosition/complete')
  @SentenceRateLimit(60, 60_000)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark one session character as completed' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiParam({ name: 'characterPosition', description: 'Zero-based token position', type: Number })
  @ApiResponse({ status: 200, description: 'Updated session + progress' })
  @ApiResponse({ status: 400, description: 'Character not practiceable or validation error' })
  @ApiResponse({ status: 403, description: 'Session belongs to another user or invalid guest token' })
  @ApiResponse({ status: 404, description: 'Session or character not found' })
  async completeCharacter(
    @Req() req: { user?: { id: string }; headers: Record<string, string | string[] | undefined> },
    @Param('sessionId') sessionId: string,
    @Param('characterPosition', ParseIntPipe) characterPosition: number,
    @Body() body: CompleteCharacterDto,
  ): Promise<{ data: CompleteSentencePracticeResponse }> {
    return this.service.completeCharacter(
      sessionId,
      characterPosition,
      body,
      req.user?.id ?? null,
      guestTokenFrom(req),
    );
  }

  /**
   * POST /sentence-practice/sessions/:sessionId/sync
   * Authenticated users adopt a guest session (set userId when it is null).
   * Requires X-Sentence-Guest-Token matching the secret issued at analyze.
   */
  @Post('sessions/:sessionId/sync')
  @UseGuards(SessionAuthGuard)
  @SentenceRateLimit(10, 60_000)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Adopt a guest sentence-practice session' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Session now owned by the user' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 403, description: 'Session belongs to another user or invalid guest token' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async sync(
    @Req() req: { user: { id: string }; headers: Record<string, string | string[] | undefined> },
    @Param('sessionId') sessionId: string,
  ): Promise<{ data: SentencePracticeSessionDto }> {
    return this.service.syncSession(sessionId, req.user.id, guestTokenFrom(req));
  }

  /**
   * DELETE /sentence-practice/sessions/:sessionId
   * Remove a session + dependents. Same access rules as GET: owner, or guest
   * presenting the issued secret. Returns 204 No Content.
   */
  @Delete('sessions/:sessionId')
  @SentenceRateLimit(30, 60_000)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a practice session and its dependents' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Session deleted' })
  @ApiResponse({ status: 403, description: 'Session belongs to another user or invalid guest token' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async deleteSession(
    @Req() req: { user?: { id: string }; headers: Record<string, string | string[] | undefined> },
    @Param('sessionId') sessionId: string,
  ): Promise<void> {
    await this.service.deleteSession(sessionId, req.user?.id ?? null, guestTokenFrom(req));
  }
}

/** Extract X-Sentence-Guest-Token from request headers (lowercase Express keys). */
function guestTokenFrom(req: {
  headers: Record<string, string | string[] | undefined>;
}): string | null {
  const raw = req.headers['x-sentence-guest-token'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value && value.length > 0 ? value : null;
}
