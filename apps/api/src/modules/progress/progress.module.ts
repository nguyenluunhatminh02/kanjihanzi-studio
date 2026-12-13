import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProgressController } from './progress.controller';
import { ProgressService } from './progress.service';
import { ProgressRepository } from './progress.repository';

/**
 * Progress Module (PRD section 18.3, 20.7, 23.1–23.3).
 * Dashboard summary, track/character/lesson progress and guest sync merge.
 */
@Module({
  imports: [AuthModule],
  controllers: [ProgressController],
  providers: [ProgressService, ProgressRepository],
  exports: [ProgressService],
})
export class ProgressModule {}
