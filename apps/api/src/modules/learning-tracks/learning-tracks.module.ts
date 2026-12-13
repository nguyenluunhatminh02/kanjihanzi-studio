import { Module } from '@nestjs/common';
import { LearningTracksController } from './learning-tracks.controller';
import { LearningTracksService } from './learning-tracks.service';

/**
 * Learning Tracks Module (PRD section 18.3).
 * Learning paths, curriculum versions and level listings.
 */
@Module({
  controllers: [LearningTracksController],
  providers: [LearningTracksService],
  exports: [LearningTracksService],
})
export class LearningTracksModule {}
