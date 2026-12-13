import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import type { LanguageCode } from '@kanjihanzi/shared';

/**
 * Query DTO for GET /tracks (PRD section 20.3).
 * Optional language filter restricted to supported language codes.
 */
export class ListTracksQueryDto {
  @ApiPropertyOptional({
    description: 'Filter tracks by language code',
    enum: ['ja', 'zh'],
    example: 'ja',
  })
  @IsOptional()
  @IsIn(['ja', 'zh'])
  language?: LanguageCode;
}
