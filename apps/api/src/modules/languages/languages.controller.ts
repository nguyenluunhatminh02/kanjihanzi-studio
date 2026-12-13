import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { LanguagesService } from './languages.service';
import { LanguageDto } from './dto/language.dto';

/**
 * Languages controller (PRD sections 18.3, 20.1).
 * - GET /languages: list supported languages (public).
 */
@ApiTags('languages')
@Controller('languages')
export class LanguagesController {
  constructor(private readonly languagesService: LanguagesService) {}

  /**
   * GET /languages
   * List supported languages (Japanese, Chinese).
   */
  @Get()
  @ApiOperation({ summary: 'List supported languages' })
  @ApiResponse({ status: 200, description: 'Languages retrieved' })
  async findAll(): Promise<{ data: LanguageDto[] }> {
    return { data: await this.languagesService.findAll() };
  }
}
