import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsArray, IsDateString } from 'class-validator';
import { ANALYTICS_EVENT_NAMES, AnalyticsEventName } from '@kanjihanzi/shared';

/**
 * GET /admin/analytics/summary query parameters.
 */
export class SummaryQueryDto {
  @ApiPropertyOptional({
    description: 'Start date (ISO-8601, inclusive)',
    example: '2026-12-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    description: 'End date (ISO-8601, exclusive)',
    example: '2026-12-31T23:59:59.999Z',
  })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({
    enum: ANALYTICS_EVENT_NAMES,
    isArray: true,
    description: 'Filter by event names',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  eventName?: AnalyticsEventName[];
}
