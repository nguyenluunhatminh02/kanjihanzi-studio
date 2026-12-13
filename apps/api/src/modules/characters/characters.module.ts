import { Module } from '@nestjs/common';
import { CharactersController } from './characters.controller';
import { CharactersService } from './characters.service';

/**
 * Characters Module (PRD section 18.3 module map).
 * Exposes the public character dictionary endpoints (PRD section 20.4):
 *   GET /characters       — cursor-paginated search/filter
 *   GET /characters/:id   — full character detail
 * Stroke-data and vocabulary sub-resources live in their own modules and
 * register their routes independently.
 */
@Module({
  controllers: [CharactersController],
  providers: [CharactersService],
  exports: [CharactersService],
})
export class CharactersModule {}
