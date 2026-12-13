import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';
import type { ReviewOutcome } from '@kanjihanzi/shared';

/**
 * Complete review request DTO (PRD section 20.8).
 * Validates character ID and review outcome.
 */
export class CompleteReviewDto {
  @ApiProperty({ description: 'Character UUID' })
  @IsUUID()
  characterId!: string;

  @ApiProperty({
    description: 'Review outcome',
    enum: ['FAILED', 'DIFFICULT', 'GOOD', 'EASY'],
  })
  @IsIn(['FAILED', 'DIFFICULT', 'GOOD', 'EASY'])
  outcome!: ReviewOutcome;
}
