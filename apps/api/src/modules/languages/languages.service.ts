import { Injectable } from '@nestjs/common';
import type { LanguageCode } from '@kanjihanzi/shared';
import { PrismaService } from '../../prisma/prisma.service';
import type { LanguageDto } from './dto/language.dto';

/**
 * Languages service (PRD section 18.3).
 * Read-only access to language metadata (ja, zh).
 */
@Injectable()
export class LanguagesService {
  constructor(private readonly prisma: PrismaService) {}

  /** All supported languages ordered by code (ja, zh). */
  async findAll(): Promise<LanguageDto[]> {
    const languages = await this.prisma.language.findMany({
      orderBy: { code: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
      },
    });

    return languages.map((language) => ({
      id: language.id,
      code: language.code as LanguageCode,
      name: language.name,
    }));
  }
}
