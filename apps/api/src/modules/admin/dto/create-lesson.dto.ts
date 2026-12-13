import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

/**
 * Character link row for lesson create (PRD section 19.2 lesson_characters).
 */
export class LessonCharacterLinkDto {
  @ApiProperty({ description: 'Character UUID' })
  @IsUUID()
  characterId!: string;

  @ApiProperty({ description: 'Display order within the lesson' })
  @IsInt()
  @Min(0)
  sortOrder!: number;
}

/**
 * POST /admin/lessons body (PRD sections 20.9, 29.1).
 * Creates a lesson and optionally links characters in one transaction.
 */
export class CreateLessonDto {
  @ApiProperty({ description: 'Parent level UUID' })
  @IsUUID()
  levelId!: string;

  @ApiProperty({ description: 'Lesson title', example: 'Numbers 1-10' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ description: 'Lesson description' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ description: 'Display order within the level' })
  @IsInt()
  @Min(0)
  sortOrder!: number;

  @ApiPropertyOptional({
    description: 'Estimated completion time in minutes',
    example: 15,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  estimatedMinutes?: number;

  @ApiPropertyOptional({
    description: 'Content publication status',
    enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
    default: 'DRAFT',
  })
  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
  status?: ContentStatus;

  @ApiPropertyOptional({
    description: 'Ordered character links to create with the lesson',
    type: [LessonCharacterLinkDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  characters?: LessonCharacterLinkDto[];
}
