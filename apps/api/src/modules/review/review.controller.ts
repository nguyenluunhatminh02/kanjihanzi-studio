import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import type {
  ReviewDueItem,
  CompleteReviewRequest,
  CompleteReviewResponse,
  ReviewStats,
  PaginatedApiSuccess,
} from '@kanjihanzi/shared';
import { ReviewService, type ReviewDueCount } from './review.service';
import { SessionAuthGuard } from '../auth/session-auth.guard';

/**
 * Review controller (PRD section 20.8).
 * - GET /review/due: list due characters
 * - GET /review/due-count: due counter for the dashboard obligation UI
 * - POST /review/complete: submit review result
 * - GET /review/stats: review statistics
 */
@ApiTags('review')
@Controller('review')
@UseGuards(SessionAuthGuard)
@ApiBearerAuth()
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  /**
   * GET /review/due
   * List characters due for review (PRD section 20.8, 24.4).
   * Prioritization: overdue, repeated fails, low mastery, stale.
   */
  @Get('due')
  @ApiOperation({ summary: 'List due characters for review' })
  @ApiResponse({ status: 200, description: 'Paginated due character list' })
  @ApiQuery({
    name: 'language',
    required: false,
    description: 'Filter by language code (ja, zh)',
  })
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
  async listDueReviews(
    @Req() req: { user: { id: string } },
    @Query('language') language?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ): Promise<PaginatedApiSuccess<ReviewDueItem>> {
    return this.reviewService.listDueReviews(req.user.id, {
      language,
      limit: limit ? Number(limit) : undefined,
      cursor,
    });
  }

  /**
   * GET /review/due-count
   * Lightweight due counter for the dashboard daily obligation UI.
   * Same count as GET /review/stats.dueCount without the extra aggregates.
   */
  @Get('due-count')
  @ApiOperation({ summary: 'Count characters currently due for review' })
  @ApiResponse({ status: 200, description: 'Due count payload ({ due, streak? })' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async getDueCount(@Req() req: { user: { id: string } }): Promise<{ data: ReviewDueCount }> {
    return { data: await this.reviewService.getDueCount(req.user.id) };
  }

  /**
   * POST /review/complete
   * Submit review result and update schedule (PRD section 20.8, 24.3).
   */
  @Post('complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete a review and update schedule' })
  @ApiResponse({ status: 200, description: 'Review completed' })
  @ApiResponse({ status: 400, description: 'Invalid review outcome' })
  @ApiResponse({ status: 404, description: 'Review schedule not found' })
  async completeReview(
    @Req() req: { user: { id: string } },
    @Body() body: CompleteReviewRequest,
  ): Promise<{ data: CompleteReviewResponse }> {
    const result = await this.reviewService.completeReview(
      req.user.id,
      body.characterId,
      body.outcome,
    );
    return { data: result };
  }

  /**
   * GET /review/stats
   * Get review statistics (PRD section 20.8).
   */
  @Get('stats')
  @ApiOperation({ summary: 'Get review statistics' })
  @ApiResponse({ status: 200, description: 'Review statistics' })
  async getReviewStats(@Req() req: { user: { id: string } }): Promise<{ data: ReviewStats }> {
    const stats = await this.reviewService.getReviewStats(req.user.id);
    return { data: stats };
  }
}
