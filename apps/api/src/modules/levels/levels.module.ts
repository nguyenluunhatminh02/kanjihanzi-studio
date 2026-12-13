import { Module } from '@nestjs/common';
import { LevelsController } from './levels.controller';
import { LessonsController } from './lessons.controller';
import { LevelsService } from './levels.service';

/**
 * Levels Module (PRD section 18.3).
 * Level-scoped lesson listings and lesson detail endpoints.
 */
@Module({
  controllers: [LevelsController, LessonsController],
  providers: [LevelsService],
  exports: [LevelsService],
})
export class LevelsModule {}
