import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import type {
  PostAnalyticsEventsResponse,
  AnalyticsSummaryResponse,
} from '@kanjihanzi/shared';
import { AnalyticsService } from './analytics.service';
import { PostAnalyticsEventsDto } from './dto/post-events.dto';
import { SummaryQueryDto } from './dto/summary-query.dto';
import { RateLimit } from './rate-limit.decorator';
import { AnalyticsRateLimitGuard } from './rate-limit.guard';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';

/**
 * Analytics controller (PRD sections 4.4, 20.1, 25.3).
 * - POST /analytics/events: public product analytics ingestion (rate-limited)
 * - GET /admin/analytics/summary: admin daily event counts
 */
@ApiTags('analytics')
@Controller()
@UseGuards(AnalyticsRateLimitGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  /**
   * POST /analytics/events
   * Ingest a batch of product analytics events (PRD 4.4).
   * Public endpoint — no auth required. Rate-limited and payload-size-capped.
   */
  @Post('analytics/events')
  @RateLimit(120, 60_000)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Ingest product analytics events',
    description:
      'Accepts a batch of product analytics events (max 100). No PII, no raw handwriting traces.',
  })
  @ApiHeader({
    name: 'Content-Type',
    required: true,
    description: 'application/json',
  })
  @ApiResponse({
    status: 202,
    description: 'Events accepted (partial acceptance possible)',
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 413, description: 'Payload too large' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async postEvents(
    @Body() dto: PostAnalyticsEventsDto,
    @Req() req: Request & { user?: { id: string } },
  ): Promise<{ data: PostAnalyticsEventsResponse }> {
    const userId = req.user?.id;
    const result = await this.analyticsService.ingestEvents(dto, userId);
    return { data: result };
  }

  /**
   * GET /admin/analytics/summary
   * Get daily event counts grouped by event name (admin only).
   */
  @Get('admin/analytics/summary')
  @UseGuards(SessionAuthGuard, AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get analytics summary (admin)',
    description: 'Daily event counts grouped by event name.',
  })
  @ApiQuery({
    name: 'from',
    required: false,
    description: 'Start date (ISO-8601, inclusive)',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    description: 'End date (ISO-8601, exclusive)',
  })
  @ApiQuery({
    name: 'eventName',
    required: false,
    description: 'Filter by event names (comma-separated)',
    style: 'form',
    explode: false,
  })
  @ApiResponse({ status: 200, description: 'Analytics summary' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Admin access required' })
  async getSummary(
    @Query() query: SummaryQueryDto,
  ): Promise<{ data: AnalyticsSummaryResponse }> {
    const result = await this.analyticsService.getSummary(query);
    return { data: result };
  }
}
