import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { LanguageCode, ScriptVariant, UpdateProfileRequest } from '@kanjihanzi/shared';

/**
 * PATCH /users/me body (PRD section 20.2). All fields optional.
 * preferredLanguage / preferredScriptVariant persist to the users table
 * (preferred_language, preferred_script_variant).
 */
export class UpdateProfileDto implements UpdateProfileRequest {
  @ApiPropertyOptional({ minLength: 1, maxLength: 50 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  displayName?: string;

  @ApiPropertyOptional({ enum: ['ja', 'zh'] })
  @IsOptional()
  @IsIn(['ja', 'zh'])
  preferredLanguage?: LanguageCode;

  @ApiPropertyOptional({
    enum: ['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'],
  })
  @IsOptional()
  @IsIn(['JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL'])
  preferredScriptVariant?: ScriptVariant;
}
