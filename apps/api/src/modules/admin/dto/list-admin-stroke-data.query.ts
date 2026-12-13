import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import type { ScriptVariant, StrokeDataPipelineStatus } from '@kanjihanzi/shared';

/**
 * Query DTO for GET /admin/stroke-data (PRD sections 29.2, 20.10).
 * Cursor-paginated stroke-data pipeline list with status filter.
 */
export class ListAdminStrokeDataQueryDto {
  @ApiPropertyOptional({
    description: 'Pipeline status filter',
    enum: ['DRAFT', 'IMPORTED', 'VALIDATING', 'REVIEWED', 'PUBLISHED', 'REJECTED', 'SUPERSEDED'],
  })
  @IsOptional()
  @IsIn(['DRAFT', 'IMPORTED', 'VALIDATING', 'REVIEWED', 'PUBLISHED', 'REJECTED', 'SUPERSEDED'])
  status?: StrokeDataPipelineStatus;

  @ApiPropertyOptional({
    description: 'Script variant filter',
    enum: ['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'],
  })
  @IsOptional()
  @IsIn(['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'])
  scriptVariant?: ScriptVariant;

  @ApiPropertyOptional({
    description: 'Free-text search over glyph or dataset version',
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
