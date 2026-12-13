import { Module } from '@nestjs/common';
import { LanguagesController } from './languages.controller';
import { LanguagesService } from './languages.service';

/**
 * Languages Module (PRD section 18.3).
 * Exposes Japanese and Chinese language metadata through GET /languages.
 */
@Module({
  controllers: [LanguagesController],
  providers: [LanguagesService],
  exports: [LanguagesService],
})
export class LanguagesModule {}
