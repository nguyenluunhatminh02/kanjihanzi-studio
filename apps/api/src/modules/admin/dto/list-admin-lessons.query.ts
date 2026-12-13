import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import type { ContentStatus } from '@kanjihanzi/shared';

/**
 * Query DTO for GET /admin/lessons (PRD sections 29.1, 20.10).
 * Cursor-paginated admin lesson list with search and filters.
 */
export class ListAdminLessonsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by level ID' })
  @IsOptional()
  @IsUUID()
  levelId?: string;

  @ApiPropertyOptional({ description: 'Filter by track ID (via level)' })
  @IsOptional()
  @IsUUID()
  trackId?: string;

  @ApiPropertyOptional({
    description: 'Content status filter',
    enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
  })
  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
  status?: ContentStatus;

  @ApiPropertyOptional({
    description: 'Free-text search over title',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({
    description: 'Page size (default 20, max 100)',
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque cursor returned as page.nextCursor',
  })
  @IsOptional()
  @IsString()
  cursor?: string;
}
