import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import type { LanguageCode, ScriptVariant, UpdateSettingsRequest } from '@kanjihanzi/shared';

/**
 * PATCH /users/me/settings body (PRD section 18.3 UsersModule:
 * "Preferred language and script settings"). All fields optional.
 */
export class UpdateSettingsDto implements UpdateSettingsRequest {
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
