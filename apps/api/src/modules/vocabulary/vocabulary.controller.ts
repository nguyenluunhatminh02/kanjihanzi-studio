import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { CharacterVocabularyItem } from '@kanjihanzi/shared';
import { VocabularyService } from './vocabulary.service';

/**
 * Character vocabulary controller (PRD section 20.4).
 * GET /characters/:id/vocabulary — example words for a character.
 * Public: character detail pages are guest-accessible (PRD section 8.3).
 */
@ApiTags('characters')
@Controller()
export class VocabularyController {
  constructor(private readonly vocabularyService: VocabularyService) {}

  @Get('characters/:id/vocabulary')
  @ApiOperation({ summary: 'List example vocabulary for a character' })
  @ApiParam({ name: 'id', description: 'Character UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Vocabulary list (possibly empty)' })
  @ApiResponse({ status: 400, description: 'Invalid character id' })
  @ApiResponse({ status: 404, description: 'Character not found' })
  async findVocabulary(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ data: CharacterVocabularyItem[] }> {
    return { data: await this.vocabularyService.findByCharacter(id) };
  }
}
