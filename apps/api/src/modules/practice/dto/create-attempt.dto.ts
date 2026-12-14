import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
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

/** One normalized pointer sample of a submitted user stroke. */
export class PointerSampleDto {
  @ApiProperty({ description: 'Normalized x in [0, 1]', example: 0.42 })
  @IsNumber()
  x!: number;

  @ApiProperty({ description: 'Normalized y in [0, 1]', example: 0.31 })
  @IsNumber()
  y!: number;

  @ApiProperty({ description: 'Epoch ms sample time', example: 1736800000000 })
  @IsNumber()
  timestamp!: number;

  @ApiPropertyOptional({ description: 'Optional pressure 0..1' })
  @IsOptional()
  @IsNumber()
  pressure?: number;
}

/**
 * A raw user stroke submitted for optional server-side re-evaluation
 * (SERVER_EVAL_VERIFY). Trajectories are only used for verification and
 * are never persisted.
 */
export class UserStrokeDto {
  @ApiPropertyOptional({ description: 'Client stroke id' })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ type: [PointerSampleDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PointerSampleDto)
  // Structural ceiling only — F-21 contract caps (64 strokes / 50k points)
  // are enforced in PracticeValidator so the response carries
  // USER_STROKES_TOO_LARGE rather than a generic class-validator error.
  @ArrayMaxSize(128)
  points!: PointerSampleDto[];

  @ApiPropertyOptional({ description: 'Stroke start epoch ms' })
  @IsOptional()
  @IsNumber()
  startedAt?: number;

  @ApiPropertyOptional({ description: 'Stroke end epoch ms' })
  @IsOptional()
  @IsNumber()
  endedAt?: number;
}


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
  @Type(() => StrokeResultDto)
  @ArrayMaxSize(64)
  strokeResults!: StrokeResultDto[];

  @ApiPropertyOptional({
    description:
      'Raw pointer trajectories for optional server-side re-evaluation ' +
      '(SERVER_EVAL_VERIFY). Not persisted.',
    type: [UserStrokeDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserStrokeDto)
  // Structural ceiling only — F-21 caps are enforced in PracticeValidator
  // (USER_STROKES_TOO_LARGE), so this sits above the contract limit of 64.
  @ArrayMaxSize(128)
  userStrokes?: UserStrokeDto[];
}
