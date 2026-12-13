import { Module } from '@nestjs/common';
import { SentencePracticeController } from './sentence-practice.controller';
import { SentencePracticeService } from './sentence-practice.service';
import { SentencePracticeRepository } from './sentence-practice.repository';
import { OptionalSessionAuthGuard } from './optional-session-auth.guard';
import { SentencePracticeRateLimitGuard } from './rate-limit.guard';
import { AuthModule } from '../auth/auth.module';

/**
 * Sentence-to-Handwriting module.
 * Analyze sentences, resolve published characters + VERIFIED stroke data,
 * and drive per-character practice sessions (guest-friendly).
 */
@Module({
  imports: [AuthModule],
  controllers: [SentencePracticeController],
  providers: [
    SentencePracticeService,
    SentencePracticeRepository,
    OptionalSessionAuthGuard,
    SentencePracticeRateLimitGuard,
  ],
  exports: [SentencePracticeService],
})
export class SentencePracticeModule {}
