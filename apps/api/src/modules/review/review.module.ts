import { Module } from '@nestjs/common';
import { ReviewController } from './review.controller';
import { ReviewService } from './review.service';
import { ReviewRepository } from './review.repository';
import { ReviewScheduler } from './review.scheduler';
import { AuthModule } from '../auth/auth.module';

/**
 * Review Module (PRD section 18.3, 20.8, 24.3-24.4).
 * Manages spaced repetition schedules, due character lists, and review outcomes.
 */
@Module({
  imports: [AuthModule],
  controllers: [ReviewController],
  providers: [ReviewService, ReviewRepository, ReviewScheduler],
  exports: [ReviewService],
})
export class ReviewModule {}
