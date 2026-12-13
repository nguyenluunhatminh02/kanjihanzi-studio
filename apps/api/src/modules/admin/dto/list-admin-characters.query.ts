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
import type { LanguageCode, ScriptVariant, ContentStatus } from '@kanjihanzi/shared';

/**
 * Query DTO for GET /admin/characters (PRD sections 29.1, 20.10).
 * Cursor-paginated admin character list with search and filters.
 */
export class ListAdminCharactersQueryDto {
  @ApiPropertyOptional({
    description: 'Language code filter',
    enum: ['ja', 'zh'],
  })
  @IsOptional()
  @IsIn(['ja', 'zh'])
  language?: LanguageCode;

  @ApiPropertyOptional({
    description: 'Script variant filter',
    enum: ['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'],
  })
  @IsOptional()
  @IsIn(['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'])
  scriptVariant?: ScriptVariant;

  @ApiPropertyOptional({
    description: 'Content status filter',
    enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
  })
  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
  status?: ContentStatus;

  @ApiPropertyOptional({
    description: 'Free-text search over glyph / meaning summary',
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
