import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
  ArrayMaxSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ANALYTICS_EVENT_NAMES, AnalyticsEventName } from '@kanjihanzi/shared';
import { MAX_EVENTS_PER_REQUEST } from '../analytics.constants';

/**
 * Single analytics event DTO (PRD section 4.4).
 * No PII, no raw handwriting traces.
 */
export class AnalyticsEventDto {
  @ApiProperty({
    enum: ANALYTICS_EVENT_NAMES,
    example: 'lesson_started',
    description: 'Event name from PRD 4.4',
  })
  @IsIn(ANALYTICS_EVENT_NAMES)
  name!: AnalyticsEventName;

  @ApiPropertyOptional({
    maxLength: 128,
    description: 'Pseudonymous client-generated identifier',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  anonymousId?: string;

  @ApiProperty({
    description: 'ISO-8601 UTC timestamp',
    example: '2026-12-12T10:30:00.000Z',
  })
  @IsString()
  ts!: string;

  @ApiPropertyOptional({
    type: Object,
    description: 'PII-free event properties',
  })
  @IsOptional()
  @IsObject()
  props?: Record<string, string | number | boolean>;
}

/**
 * POST /analytics/events request body (batch).
 */
export class PostAnalyticsEventsDto {
  @ApiProperty({
    type: [AnalyticsEventDto],
    maxItems: MAX_EVENTS_PER_REQUEST,
    description: `Array of analytics events (max ${MAX_EVENTS_PER_REQUEST})`,
  })
  @IsArray()
  @ArrayMaxSize(MAX_EVENTS_PER_REQUEST)
  @ValidateNested({ each: true })
  @Type(() => AnalyticsEventDto)
  events!: AnalyticsEventDto[];
}
