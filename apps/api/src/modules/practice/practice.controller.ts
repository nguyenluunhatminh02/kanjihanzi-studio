import {
  BadRequestException,
  Controller,
  Post,
  Get,
  Param,
  Body,
  Query,
  Headers,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import type {
  CreateAttemptResponse,
  AttemptDetail,
  CharacterAttemptHistory,
  PaginatedApiSuccess,
  PracticeAttemptRecord,
} from '@kanjihanzi/shared';
import { PracticeService } from './practice.service';
import { CreateAttemptDto } from './dto/create-attempt.dto';
import { SessionAuthGuard } from '../auth/session-auth.guard';

/**
 * Practice controller (PRD section 20.6).
 * - POST /practice/attempts: create attempt (auth required for sync)
 * - GET /practice/attempts: list user attempts (auth required)
 * - GET /practice/attempts/:id: attempt detail (auth required)
 * - GET /practice/characters/:id/history: character history (auth required)
 */
@ApiTags('practice')
@Controller('practice')
export class PracticeController {
  constructor(private readonly practiceService: PracticeService) {}

  /**
   * POST /practice/attempts
   * Create a writing attempt. Auth required for server-side sync (PRD 20.6).
   * Idempotency-Key header must match body idempotencyKey.
   */
  @Post('attempts')
  @UseGuards(SessionAuthGuard)
  @ApiBearerAuth()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'UUID idempotency key matching body.idempotencyKey',
  })
  @ApiOperation({ summary: 'Create a writing attempt' })
  @ApiResponse({ status: 201, description: 'Attempt saved' })
  @ApiResponse({
    status: 400,
    description:
      'Validation error, or Idempotency-Key header missing/mismatched (code IDEMPOTENCY_HEADER_INVALID)',
  })
  @ApiResponse({ status: 409, description: 'Idempotency key conflict' })
  @HttpCode(HttpStatus.CREATED)
  async createAttempt(
    @Req() req: { user: { id: string } },
    @Headers('idempotency-key') headerKey: string | undefined,
    @Body() dto: CreateAttemptDto,
  ): Promise<{ data: CreateAttemptResponse }> {
    // Header/body idempotency key must match (PRD 20.6) — enforced, not advisory.
    if (!headerKey || headerKey !== dto.idempotencyKey) {
      throw new BadRequestException({
        code: 'IDEMPOTENCY_HEADER_INVALID',
        message: 'Idempotency-Key header is required and must match body.idempotencyKey',
      });
    }

    const result = await this.practiceService.createAttempt(req.user.id, dto);
    return { data: result };
  }

  /**
   * GET /practice/attempts
   * List user's attempts with cursor pagination.
   */
  @Get('attempts')
  @UseGuards(SessionAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List user attempts' })
  @ApiResponse({ status: 200, description: 'Paginated attempt list' })
  async listAttempts(
    @Req() req: { user: { id: string } },
    @Query('characterId') characterId?: string,
    @Query('lessonId') lessonId?: string,
    @Query('mode') mode?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ): Promise<PaginatedApiSuccess<PracticeAttemptRecord>> {
    return this.practiceService.listAttempts(req.user.id, {
      characterId,
      lessonId,
      mode,
      limit: limit ? Number(limit) : undefined,
      cursor,
    });
  }

  /**
   * GET /practice/attempts/:id
   * Get attempt detail with stroke-level results.
   */
  @Get('attempts/:id')
  @UseGuards(SessionAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get attempt detail' })
  @ApiResponse({ status: 200, description: 'Attempt detail' })
  @ApiResponse({ status: 404, description: 'Attempt not found' })
  async getAttemptDetail(
    @Req() req: { user: { id: string } },
    @Param('id') id: string,
  ): Promise<{ data: AttemptDetail }> {
    const detail = await this.practiceService.getAttemptDetail(req.user.id, id);
    return { data: detail };
  }

  /**
   * GET /practice/characters/:id/history
   * Get all attempts for a specific character.
   */
  @Get('characters/:id/history')
  @UseGuards(SessionAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get character attempt history' })
  @ApiResponse({ status: 200, description: 'Character history' })
  @ApiResponse({ status: 404, description: 'Character not found' })
  async getCharacterHistory(
    @Req() req: { user: { id: string } },
    @Param('id') characterId: string,
  ): Promise<{ data: CharacterAttemptHistory }> {
    const history = await this.practiceService.getCharacterHistory(req.user.id, characterId);
    return { data: history };
  }
}
