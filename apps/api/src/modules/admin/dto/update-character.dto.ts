import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { LanguageCode, ScriptVariant, ContentStatus } from '@kanjihanzi/shared';
import {
  CharacterMeaningDto,
  CharacterReadingDto,
  CharacterSentenceDto,
  CurriculumMappingDto,
} from './create-character.dto';

/**
 * PATCH /admin/characters/:id body (PRD sections 20.9, 29.1).
 * All fields optional. When `readings`, `meanings` or `sentences` is present
 * the corresponding row set is replaced wholesale (empty array clears it);
 * when absent the existing rows are left untouched.
 */
export class UpdateCharacterDto {
  @ApiPropertyOptional({ description: 'Glyph to display', example: '日' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  glyph?: string;

  @ApiPropertyOptional({ description: 'Unicode sequence', example: 'U+65E5' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  unicodeSequence?: string;

  @ApiPropertyOptional({ description: 'Language track code', enum: ['ja', 'zh'] })
  @IsOptional()
  @IsIn(['ja', 'zh'])
  languageCode?: LanguageCode;

  @ApiPropertyOptional({
    description: 'Script variant identity',
    enum: ['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'],
  })
  @IsOptional()
  @IsIn(['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'])
  scriptVariant?: ScriptVariant;

  @ApiPropertyOptional({ description: 'Expected stroke count', example: 4 })
  @IsOptional()
  @IsInt()
  @Min(1)
  strokeCount?: number;

  @ApiPropertyOptional({ description: 'Short summary of meanings' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  meaningSummary?: string;

  @ApiPropertyOptional({
    description: 'Optional mnemonic/story hint shown on the character detail page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  mnemonic?: string;

  @ApiPropertyOptional({ description: 'Radical glyph or name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  radical?: string;

  @ApiPropertyOptional({
    description:
      'Writing standard label; accepted for contract compatibility, not persisted yet (TODO: schema column)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  writingStandard?: string;

  @ApiPropertyOptional({
    description: 'Content publication status (DRAFT | PUBLISHED | ARCHIVED)',
    enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
  })
  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
  status?: ContentStatus;

  @ApiPropertyOptional({
    description: 'Full replacement set of readings; empty array clears all readings',
    type: [CharacterReadingDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  readings?: CharacterReadingDto[];

  @ApiPropertyOptional({
    description: 'Full replacement set of meanings; empty array clears all meanings',
    type: [CharacterMeaningDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  meanings?: CharacterMeaningDto[];

  @ApiPropertyOptional({
    description:
      'Full replacement set of example sentences (JSONB); empty array clears all sentences',
    type: [CharacterSentenceDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  sentences?: CharacterSentenceDto[];

  @ApiPropertyOptional({
    description:
      'Full replacement set of curriculum mappings; empty array clears all mappings',
    type: [CurriculumMappingDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  curriculumMappings?: CurriculumMappingDto[];

  @ApiPropertyOptional({
    description: 'Optional change note recorded in the audit log (PRD 29.3)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
