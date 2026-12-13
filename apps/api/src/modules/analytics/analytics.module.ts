import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { AnalyticsRepository } from './analytics.repository';
import { AnalyticsRateLimitGuard } from './rate-limit.guard';
import { AuthModule } from '../auth/auth.module';

/**
 * Analytics Module (PRD sections 4.4, 25.3).
 * Public product analytics ingestion and admin summary queries.
 * No PII, no raw handwriting traces.
 */
@Module({
  imports: [AuthModule],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, AnalyticsRepository, AnalyticsRateLimitGuard],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
