import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { ContentStatus } from '@kanjihanzi/shared';
import { LessonCharacterLinkDto } from './create-lesson.dto';

/**
 * PATCH /admin/lessons/:id body (PRD sections 20.9, 29.1).
 * All fields optional. When `characters` is present the link set is
 * replaced wholesale (empty array clears all links).
 */
export class UpdateLessonDto {
  @ApiPropertyOptional({ description: 'Parent level UUID (re-parent the lesson)' })
  @IsOptional()
  @IsUUID()
  levelId?: string;

  @ApiPropertyOptional({ description: 'Lesson title' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ description: 'Lesson description' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Display order within the level' })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'Estimated completion time in minutes' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  estimatedMinutes?: number;

  @ApiPropertyOptional({
    description: 'Content publication status',
    enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
  })
  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
  status?: ContentStatus;

  @ApiPropertyOptional({
    description:
      'Full replacement set of character links; empty array clears all links',
    type: [LessonCharacterLinkDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  characters?: LessonCharacterLinkDto[];

  @ApiPropertyOptional({
    description: 'Optional change note recorded in the audit log (PRD 29.3)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
