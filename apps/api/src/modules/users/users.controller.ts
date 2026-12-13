import { Body, Controller, Get, HttpCode, HttpStatus, Patch, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { UserProfile, UserSettings } from '@kanjihanzi/shared';
import { CurrentUser } from '../auth/current-user.decorator';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { UsersService } from './users.service';

/**
 * Current-profile and settings endpoints (PRD sections 20.2, 18.3).
 * GET/PATCH /users/me plus the focused GET/PATCH /users/me/settings surface.
 * Migrated out of AuthModule so authentication stays limited to
 * register/login/logout/refresh (see AuthModule controllers).
 */
@ApiTags('users')
@ApiCookieAuth('kh_session')
@UseGuards(SessionAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** GET /users/me — current profile. */
  @Get('me')
  @ApiOperation({ summary: 'Get the current user profile' })
  @ApiResponse({ status: 200, description: 'Profile returned' })
  @ApiResponse({ status: 401, description: 'Not authenticated' })
  async getMe(@CurrentUser() user: UserProfile): Promise<{ data: UserProfile }> {
    return { data: await this.usersService.getProfile(user.id) };
  }

  /** PATCH /users/me — update displayName and/or preferred language/script. */
  @Patch('me')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update the current user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  @ApiResponse({ status: 400, description: 'Validation failure' })
  @ApiResponse({ status: 401, description: 'Not authenticated' })
  async updateMe(
    @CurrentUser('id') userId: string,
    @Body() body: UpdateProfileDto,
  ): Promise<{ data: UserProfile }> {
    return { data: await this.usersService.updateProfile(userId, body) };
  }

  /** GET /users/me/settings — preferred language and script settings. */
  @Get('me/settings')
  @ApiOperation({ summary: 'Get the current user settings' })
  @ApiResponse({ status: 200, description: 'Settings returned' })
  @ApiResponse({ status: 401, description: 'Not authenticated' })
  async getSettings(
    @CurrentUser('id') userId: string,
  ): Promise<{ data: UserSettings }> {
    return { data: await this.usersService.getSettings(userId) };
  }

  /** PATCH /users/me/settings — update preferred language and/or script. */
  @Patch('me/settings')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update the current user settings' })
  @ApiResponse({ status: 200, description: 'Settings updated' })
  @ApiResponse({ status: 400, description: 'Validation failure' })
  @ApiResponse({ status: 401, description: 'Not authenticated' })
  async updateSettings(
    @CurrentUser('id') userId: string,
    @Body() body: UpdateSettingsDto,
  ): Promise<{ data: UserSettings }> {
    return { data: await this.usersService.updateSettings(userId, body) };
  }
}
