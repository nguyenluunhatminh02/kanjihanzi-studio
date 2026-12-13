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

/**
 * Query DTO for GET /characters (PRD sections 20.4, 20.10).
 * All filters are optional; `scriptVariant` extends the shared contract with
 * the dictionary UI filter (PRD 10.4 / E03-02).
 */
export class ListCharactersQueryDto {
  @ApiPropertyOptional({
    description: 'Language code filter',
    enum: ['ja', 'zh'],
  })
  @IsOptional()
  @IsIn(['ja', 'zh'])
  language?: 'ja' | 'zh';

  @ApiPropertyOptional({
    description: 'Script variant filter',
    enum: ['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'],
  })
  @IsOptional()
  @IsIn(['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'])
  scriptVariant?: 'JAPANESE_KANJI' | 'CHINESE_SIMPLIFIED' | 'CHINESE_TRADITIONAL';

  @ApiPropertyOptional({
    description: 'Level code, e.g. "N5" or "BEGINNER"',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  level?: string;

  @ApiPropertyOptional({
    description: 'Free-text search over glyph / meanings / readings',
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
