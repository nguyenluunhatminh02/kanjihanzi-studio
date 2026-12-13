import { Module } from '@nestjs/common';
import { PracticeController } from './practice.controller';
import { PracticeService } from './practice.service';
import { PracticeRepository } from './practice.repository';
import { PracticeValidator } from './practice.validator';
import { PracticeMapper } from './practice.mapper';
import { PracticeMasteryService } from './practice.mastery.service';
import { AuthModule } from '../auth/auth.module';

/**
 * Practice Module (PRD section 18.3).
 * Handles attempt ingestion, validation, idempotency, history and mastery updates.
 */
@Module({
  imports: [AuthModule],
  controllers: [PracticeController],
  providers: [
    PracticeService,
    PracticeRepository,
    PracticeValidator,
    PracticeMapper,
    PracticeMasteryService,
  ],
  exports: [PracticeService],
})
export class PracticeModule {}
