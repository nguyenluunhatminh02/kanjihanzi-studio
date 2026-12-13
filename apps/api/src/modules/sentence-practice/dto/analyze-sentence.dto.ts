import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Analyze request body (class-validator twin of
 * analyzeSentenceRequestSchema from @kanjihanzi/shared).
 * Zod re-validates language/script pairing in the service.
 */
export class AnalyzeSentenceDto {
  @ApiProperty({
    description: 'Sentence text to analyze (NFC-normalized server-side)',
    example: '私は学生です。',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  text!: string;

  @ApiProperty({ description: 'Language track', enum: ['ja', 'zh'] })
  @IsIn(['ja', 'zh'])
  language!: 'ja' | 'zh';

  @ApiProperty({
    description: 'Script identity',
    enum: ['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'],
  })
  @IsIn(['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'])
  scriptVariant!: 'JAPANESE_KANJI' | 'CHINESE_SIMPLIFIED' | 'CHINESE_TRADITIONAL';
}
