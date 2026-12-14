import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { StrokeDataModule } from './modules/stroke-data/stroke-data.module';
import { ReviewModule } from './modules/review/review.module';
import { PracticeModule } from './modules/practice/practice.module';
import { LanguagesModule } from './modules/languages/languages.module';
import { LearningTracksModule } from './modules/learning-tracks/learning-tracks.module';
import { LevelsModule } from './modules/levels/levels.module';
import { LessonsModule } from './modules/lessons/lessons.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { UsersModule } from './modules/users/users.module';
import { VocabularyModule } from './modules/vocabulary/vocabulary.module';
import { AdminModule } from './modules/admin/admin.module';
import { CharactersModule } from './modules/characters/characters.module';
import { ProgressModule } from './modules/progress/progress.module';
import { SentencePracticeModule } from './modules/sentence-practice/sentence-practice.module';
import { RateLimitModule } from './modules/rate-limit/rate-limit.module';

/**
 * Root application module.
 * Imports all feature modules and global infrastructure.
 */
@Module({
  imports: [
    // Global configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // Global infrastructure
    PrismaModule,
    RateLimitModule,

    // Feature modules
    AuthModule,
    HealthModule,
    StrokeDataModule,
    ReviewModule,
    PracticeModule,
    LanguagesModule,
    LearningTracksModule,
    LevelsModule,
    LessonsModule,
    AnalyticsModule,
    UsersModule,
    VocabularyModule,
    AdminModule,
    CharactersModule,
    ProgressModule,
    SentencePracticeModule,
  ],
})
export class AppModule {}
