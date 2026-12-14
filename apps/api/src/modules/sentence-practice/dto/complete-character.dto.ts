import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';

/**
 * Complete one session character: mark COMPLETED and record an attempt.
 *
 * Authenticated sessions must supply a `writing_attempts` ledger row (P0
 * gate): the row must exist, belong to the caller, match this character and
 * be PASSED. Guest sessions cannot own ledger rows (evaluation is
 * browser-side per ADR-002), so they must instead send an explicit
 * `clientResult: 'PASSED'` claim — an empty body is rejected for everyone.
 * Presence is enforced in the service so failures carry precise codes.
 */
export class CompleteCharacterDto {
  @ApiPropertyOptional({
    description:
      'writing_attempts.id backing this completion (must be PASSED and for this character)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  writingAttemptId?: string;

  @ApiPropertyOptional({
    description:
      'Guest-only: explicit client evaluation claim. Must be PASSED. Authenticated sessions must use writingAttemptId instead.',
    enum: ['PASSED'],
  })
  @IsOptional()
  @IsIn(['PASSED'])
  clientResult?: 'PASSED';
}
