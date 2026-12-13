import { Module } from '@nestjs/common';
import { VocabularyController } from './vocabulary.controller';
import { VocabularyService } from './vocabulary.service';

/**
 * Vocabulary Module (PRD section 18.3 module map).
 * Exposes example vocabulary for a character through
 * GET /characters/:id/vocabulary (PRD section 20.4).
 */
@Module({
  controllers: [VocabularyController],
  providers: [VocabularyService],
  exports: [VocabularyService],
})
export class VocabularyModule {}
