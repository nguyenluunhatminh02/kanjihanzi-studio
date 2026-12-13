import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/**
 * Query DTO for GET /levels/:id/lessons (PRD sections 20.3, 20.10).
 * Cursor pagination over published lessons ordered by sort_order.
 */
export class ListLessonsQueryDto {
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
