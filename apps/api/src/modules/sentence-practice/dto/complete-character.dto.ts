import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * Complete one session character: mark COMPLETED and record an attempt.
 * Optionally links the corresponding writing_attempts ledger row.
 */
export class CompleteCharacterDto {
  @ApiPropertyOptional({
    description: 'Optional writing_attempts.id to link this completion to',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  writingAttemptId?: string;
}
