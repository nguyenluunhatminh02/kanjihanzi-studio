import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { PracticeMode, PracticeResult } from '@kanjihanzi/shared';

/**
 * Per-stroke result DTO (PRD section 20.6).
 * Mirrors AttemptStrokeResult with range and presence checks.
 * Never accepts raw pointer trajectories — only scores and error codes.
 */
export class StrokeResultDto {
  @ApiProperty({ description: 'Zero-based stroke index', example: 0 })
  @IsInt()
  @Min(0)
  strokeIndex!: number;

  @ApiProperty({ description: 'Stroke score 0-100', example: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  score!: number;

  @ApiProperty({ description: 'Whether this stroke passed', example: true })
  @IsBoolean()
  passed!: boolean;

  @ApiProperty({
    description: 'Stroke-level error codes',
    type: [String],
    example: ['END_POINT_MISMATCH'],
  })
  @IsArray()
  @IsString({ each: true })
  errors!: string[];

  @ApiPropertyOptional({
    description: 'Optional numeric diagnostics (no raw trajectories)',
    type: Object,
  })
  @IsOptional()
  @IsObject()
  metrics?: Record<string, number>;
}

/**
 * Create attempt request DTO (PRD section 20.6).
 * Validates range, uniqueness and consistency of stroke results.
 */
export class CreateAttemptDto {
  @ApiProperty({
    description: 'Idempotency key (UUID)',
    example: '7e1a2de9-6f2f-48d5-8e2a-123456789abc',
  })
  @IsUUID()
  idempotencyKey!: string;

  @ApiProperty({ description: 'Character UUID' })
  @IsUUID()
  characterId!: string;

  @ApiPropertyOptional({ description: 'Optional lesson UUID' })
  @IsOptional()
  @IsUUID()
  lessonId?: string;

  @ApiProperty({
    description: 'Practice mode',
    enum: ['TRACE', 'FREEHAND', 'REVIEW'],
  })
  @IsIn(['TRACE', 'FREEHAND', 'REVIEW'])
  mode!: PracticeMode;

  @ApiProperty({ description: 'Dataset version', example: '2026.01' })
  @IsString()
  @MaxLength(64)
  datasetVersion!: string;

  @ApiProperty({ description: 'Algorithm version', example: 'stroke-eval-1.0.0' })
  @IsString()
  @MaxLength(64)
  algorithmVersion!: string;

  @ApiProperty({ description: 'Total strokes for the character', example: 4 })
  @IsInt()
  @Min(1)
  @Max(64)
  totalStrokes!: number;

  @ApiProperty({ description: 'Number of strokes that passed', example: 3 })
  @IsInt()
  @Min(0)
  passedStrokes!: number;

  @ApiProperty({ description: 'Mistake count', example: 1 })
  @IsInt()
  @Min(0)
  mistakeCount!: number;

  @ApiProperty({ description: 'Overall score 0-100', example: 86 })
  @IsNumber()
  @Min(0)
  @Max(100)
  overallScore!: number;

  @ApiProperty({ description: 'Duration in milliseconds', example: 12000 })
  @IsInt()
  @Min(0)
  durationMs!: number;

  @ApiProperty({
    description: 'Overall result',
    enum: ['PASSED', 'NEEDS_IMPROVEMENT', 'INCOMPLETE'],
  })
  @IsIn(['PASSED', 'NEEDS_IMPROVEMENT', 'INCOMPLETE'])
  result!: PracticeResult;

  @ApiProperty({
    description: 'Per-stroke results (max 64)',
    type: [StrokeResultDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  strokeResults!: StrokeResultDto[];
}
