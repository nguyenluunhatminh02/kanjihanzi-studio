import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type {
  CharacterDetail,
  CharacterSummary,
  PaginatedApiSuccess,
  RelatedCharacterItem,
} from '@kanjihanzi/shared';
import { CharactersService } from './characters.service';
import { ListCharactersQueryDto } from './dto/list-characters.query';

/**
 * Characters controller (PRD section 20.4).
 * Public dictionary endpoints — character pages are guest-accessible
 * (PRD section 8.3). Stroke-data and vocabulary sub-resources are served
 * by their own controllers under the same path prefix.
 */
@ApiTags('characters')
@Controller()
export class CharactersController {
  constructor(private readonly charactersService: CharactersService) {}

  /**
   * GET /characters — cursor-paginated search/filter (PRD 20.4, 20.10).
   */
  @Get('characters')
  @ApiOperation({ summary: 'Search and filter characters' })
  @ApiQuery({ name: 'language', required: false, enum: ['ja', 'zh'] })
  @ApiQuery({
    name: 'scriptVariant',
    required: false,
    enum: ['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'],
  })
  @ApiQuery({
    name: 'level',
    required: false,
    description: 'Level code, e.g. "N5" or "BEGINNER"',
  })
  @ApiQuery({
    name: 'q',
    required: false,
    description: 'Free-text search over glyph / meanings / readings',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Page size (default 20, max 100)',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Opaque cursor for pagination',
  })
  @ApiResponse({ status: 200, description: 'Character page retrieved' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async findAll(
    @Query() query: ListCharactersQueryDto,
  ): Promise<PaginatedApiSuccess<CharacterSummary>> {
    return this.charactersService.findAll(query);
  }

  /**
   * GET /characters/:id — full character detail (PRD 20.4).
   */
  @Get('characters/:id')
  @ApiOperation({ summary: 'Get character detail' })
  @ApiParam({ name: 'id', description: 'Character UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Character detail retrieved' })
  @ApiResponse({ status: 400, description: 'Invalid character id' })
  @ApiResponse({ status: 404, description: 'Character not found' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ data: CharacterDetail }> {
    return { data: await this.charactersService.findOne(id) };
  }

  /**
   * GET /characters/:id/related — related characters (PRD 20.4).
   * Returns characters that share the same radical or curriculum level,
   * limited to 10 results.
   */
  @Get('characters/:id/related')
  @ApiOperation({ summary: 'Get related characters' })
  @ApiParam({ name: 'id', description: 'Character UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Related characters retrieved' })
  @ApiResponse({ status: 400, description: 'Invalid character id' })
  @ApiResponse({ status: 404, description: 'Character not found' })
  async findRelated(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ data: RelatedCharacterItem[] }> {
    return { data: await this.charactersService.findRelated(id) };
  }
}
