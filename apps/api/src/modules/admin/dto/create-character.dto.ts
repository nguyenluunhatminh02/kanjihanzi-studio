import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
import type { LanguageCode, ReadingType, ScriptVariant } from '@kanjihanzi/shared';

/**
 * Reading row DTO for character create/update (PRD sections 19.2, 29.1).
 * Maps to character_readings (readingType / reading columns).
 */
export class CharacterReadingDto {
  @ApiProperty({
    description: 'Reading category',
    enum: ['ONYOMI', 'KUNYOMI', 'PINYIN', 'ZHUYIN', 'OTHER'],
  })
  @IsIn(['ONYOMI', 'KUNYOMI', 'PINYIN', 'ZHUYIN', 'OTHER'])
  type!: ReadingType;

  @ApiProperty({ description: 'Reading text', example: 'ニチ' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  value!: string;

  @ApiPropertyOptional({ description: 'Display order (defaults to array index)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'Optional editorial notes' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/**
 * Meaning row DTO for character create/update (PRD sections 19.2, 29.1).
 * Maps to character_meanings.
 */
export class CharacterMeaningDto {
  @ApiProperty({ description: 'Meaning text', example: 'sun; day' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  meaning!: string;

  @ApiProperty({ description: 'Gloss language code', example: 'en' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  language!: string;

  @ApiPropertyOptional({ description: 'Display order (defaults to array index)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

/**
 * POST /admin/characters body (PRD sections 20.9, 29.1).
 * Creates character metadata plus optional readings and meanings.
 * writingStandard is accepted per the shared contract but not persisted
 * until a characters.writing_standard column exists (TODO: schema).
 */
export class CreateCharacterDto {
  @ApiProperty({ description: 'Glyph to display', example: '日' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  glyph!: string;

  @ApiProperty({ description: 'Unicode sequence', example: 'U+65E5' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  unicodeSequence!: string;

  @ApiProperty({ description: 'Language track code', enum: ['ja', 'zh'] })
  @IsIn(['ja', 'zh'])
  languageCode!: LanguageCode;

  @ApiProperty({
    description: 'Script variant identity',
    enum: ['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'],
  })
  @IsIn(['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'])
  scriptVariant!: ScriptVariant;

  @ApiProperty({ description: 'Expected stroke count', example: 4 })
  @IsInt()
  @Min(1)
  strokeCount!: number;

  @ApiPropertyOptional({ description: 'Short summary of meanings' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  meaningSummary?: string;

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
    description: 'Readings to create with the character',
    type: [CharacterReadingDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  readings?: CharacterReadingDto[];

  @ApiPropertyOptional({
    description: 'Meanings to create with the character',
    type: [CharacterMeaningDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  meanings?: CharacterMeaningDto[];
}
