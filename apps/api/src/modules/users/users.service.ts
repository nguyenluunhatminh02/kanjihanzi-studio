import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma, User } from '@prisma/client';
import type {
  UpdateProfileRequest,
  UpdateSettingsRequest,
  UserProfile,
  UserSettings,
} from '@kanjihanzi/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiHttpException } from '../auth/api-http.exception';
import { toUserProfile, toUserSettings } from './user.mapper';

/**
 * Profile and settings business rules (PRD sections 18.3, 20.2).
 * Owns GET/PATCH /users/me and GET/PATCH /users/me/settings.
 */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** GET /users/me — full profile for the authenticated user. */
  async getProfile(userId: string): Promise<UserProfile> {
    return toUserProfile(await this.findUser(userId));
  }

  /**
   * PATCH /users/me — update displayName and/or preferred language/script.
   * An empty patch is a no-op that returns the current profile.
   */
  async updateProfile(
    userId: string,
    patch: UpdateProfileRequest,
  ): Promise<UserProfile> {
    const data: Prisma.UserUpdateInput = {};

    if (patch.displayName !== undefined) {
      const displayName = patch.displayName.trim();
      if (displayName.length === 0) {
        throw new ApiHttpException(
          HttpStatus.BAD_REQUEST,
          'VALIDATION_ERROR',
          'displayName must not be empty',
          [{ field: 'displayName', message: 'displayName must not be empty' }],
        );
      }
      data.displayName = displayName;
    }
    if (patch.preferredLanguage !== undefined) {
      data.preferredLanguage = patch.preferredLanguage;
    }
    if (patch.preferredScriptVariant !== undefined) {
      data.preferredScriptVariant = patch.preferredScriptVariant;
    }

    if (Object.keys(data).length === 0) {
      return this.getProfile(userId);
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
    });
    return toUserProfile(user);
  }

  /** GET /users/me/settings — preferred language and script only. */
  async getSettings(userId: string): Promise<UserSettings> {
    return toUserSettings(await this.findUser(userId));
  }

  /**
   * PATCH /users/me/settings — update preferred language and/or script.
   * An empty patch is a no-op that returns the current settings.
   */
  async updateSettings(
    userId: string,
    patch: UpdateSettingsRequest,
  ): Promise<UserSettings> {
    const data: Prisma.UserUpdateInput = {};
    if (patch.preferredLanguage !== undefined) {
      data.preferredLanguage = patch.preferredLanguage;
    }
    if (patch.preferredScriptVariant !== undefined) {
      data.preferredScriptVariant = patch.preferredScriptVariant;
    }

    if (Object.keys(data).length === 0) {
      return this.getSettings(userId);
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
    });
    return toUserSettings(user);
  }

  /** Load the user or fail with the standard NOT_FOUND envelope. */
  private async findUser(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new ApiHttpException(
        HttpStatus.NOT_FOUND,
        'NOT_FOUND',
        'User not found',
      );
    }
    return user;
  }
}
