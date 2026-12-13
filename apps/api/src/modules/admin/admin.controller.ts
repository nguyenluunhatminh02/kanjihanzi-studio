import {
  Controller,
  Post,
  Patch,
  Get,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiCookieAuth,
} from '@nestjs/swagger';
import type {
  ApiSuccess,
  PaginatedApiSuccess,
  CharacterSummary,
  ImportStrokeDataRequest,
  ValidateStrokeDataResponse,
  PublishStrokeDataResponse,
} from '@kanjihanzi/shared';
import type { AdminAuditLogItem } from './admin.types';
import { AdminService } from './admin.service';
import { AdminAuditService } from './admin-audit.service';
import { StrokeDataService } from '../stroke-data/stroke-data.service';
import { CreateCharacterDto } from './dto/create-character.dto';
import { UpdateCharacterDto } from './dto/update-character.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs.query';
import { ListAdminCharactersQueryDto } from './dto/list-admin-characters.query';
import { ListAdminLessonsQueryDto } from './dto/list-admin-lessons.query';
import { ListAdminStrokeDataQueryDto } from './dto/list-admin-stroke-data.query';
import { ListAdminUsersQueryDto } from './dto/list-admin-users.query';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';
import { AdminGuard } from '../../common/guards/admin.guard';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { UserProfile } from '@kanjihanzi/shared';
import type {
  AdminCharacterSummary,
  AdminCharacterDetail,
  AdminLessonSummary,
  AdminLessonDetail,
  AdminStrokeDataSetSummary,
  AdminUserSummary,
} from './admin.types';

/**
 * Admin controller (PRD sections 20.9, 29.1-29.3).
 * All routes require ADMIN role. Every mutating action records an audit log.
 *
 * Stroke-data import/validate/publish delegate to StrokeDataService and add
 * audit logging around the delegated call.
 */
@ApiTags('admin')
@ApiCookieAuth('kh_session')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(SessionAuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly auditService: AdminAuditService,
    private readonly strokeDataService: StrokeDataService,
  ) {}

  // ---------------------------------------------------------------------------
  // Characters
  // ---------------------------------------------------------------------------

  /** GET /admin/characters — cursor-paginated admin character list. */
  @Get('characters')
  @ApiOperation({ summary: 'List characters (admin only)' })
  @ApiResponse({ status: 200, description: 'Character list' })
  async listCharacters(
    @Query() query: ListAdminCharactersQueryDto,
  ): Promise<PaginatedApiSuccess<AdminCharacterSummary>> {
    return this.adminService.listCharacters(query);
  }

  /** GET /admin/characters/:id — full admin character detail for edit forms. */
  @Get('characters/:id')
  @ApiOperation({ summary: 'Get character detail (admin only)' })
  @ApiParam({ name: 'id', description: 'Character UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Character detail' })
  @ApiResponse({ status: 404, description: 'Character not found' })
  async getCharacter(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccess<AdminCharacterDetail>> {
    const result = await this.adminService.getCharacterDetail(id);
    return { data: result };
  }

  /** POST /admin/characters — create character with optional readings/meanings. */
  @Post('characters')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create character (admin only)' })
  @ApiResponse({ status: 201, description: 'Character created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 409, description: 'Duplicate character identity' })
  async createCharacter(
    @CurrentUser() user: UserProfile,
    @Body() dto: CreateCharacterDto,
  ): Promise<ApiSuccess<CharacterSummary>> {
    const result = await this.adminService.createCharacter(user.id, dto);
    return { data: result };
  }

  /** PATCH /admin/characters/:id — update character metadata and/or readings/meanings. */
  @Patch('characters/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update character (admin only)' })
  @ApiParam({ name: 'id', description: 'Character UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Character updated' })
  @ApiResponse({ status: 404, description: 'Character not found' })
  @ApiResponse({ status: 409, description: 'Duplicate character identity' })
  async updateCharacter(
    @CurrentUser() user: UserProfile,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCharacterDto,
  ): Promise<ApiSuccess<CharacterSummary>> {
    const result = await this.adminService.updateCharacter(user.id, id, dto);
    return { data: result };
  }

  // ---------------------------------------------------------------------------
  // Lessons
  // ---------------------------------------------------------------------------

  /** GET /admin/lessons — cursor-paginated admin lesson list. */
  @Get('lessons')
  @ApiOperation({ summary: 'List lessons (admin only)' })
  @ApiResponse({ status: 200, description: 'Lesson list' })
  async listLessons(
    @Query() query: ListAdminLessonsQueryDto,
  ): Promise<PaginatedApiSuccess<AdminLessonSummary>> {
    return this.adminService.listLessons(query);
  }

  /** GET /admin/lessons/:id — admin lesson detail with ordered characters. */
  @Get('lessons/:id')
  @ApiOperation({ summary: 'Get lesson detail (admin only)' })
  @ApiParam({ name: 'id', description: 'Lesson UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Lesson detail' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  async getLesson(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccess<AdminLessonDetail>> {
    const result = await this.adminService.getLessonDetail(id);
    return { data: result };
  }

  /** POST /admin/lessons — create lesson with optional character links. */
  @Post('lessons')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create lesson (admin only)' })
  @ApiResponse({ status: 201, description: 'Lesson created' })
  @ApiResponse({ status: 404, description: 'Level not found' })
  async createLesson(
    @CurrentUser() user: UserProfile,
    @Body() dto: CreateLessonDto,
  ): Promise<ApiSuccess<{ id: string }>> {
    const result = await this.adminService.createLesson(user.id, dto);
    return { data: result };
  }

  /** PATCH /admin/lessons/:id — update lesson and/or character links. */
  @Patch('lessons/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update lesson (admin only)' })
  @ApiParam({ name: 'id', description: 'Lesson UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Lesson updated' })
  @ApiResponse({ status: 404, description: 'Lesson or level not found' })
  async updateLesson(
    @CurrentUser() user: UserProfile,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLessonDto,
  ): Promise<ApiSuccess<{ id: string }>> {
    const result = await this.adminService.updateLesson(user.id, id, dto);
    return { data: result };
  }

  // ---------------------------------------------------------------------------
  // Stroke data (delegated to StrokeDataService with audit logging)
  // ---------------------------------------------------------------------------

  /** GET /admin/stroke-data — cursor-paginated stroke-data pipeline list. */
  @Get('stroke-data')
  @ApiOperation({ summary: 'List stroke data (admin only)' })
  @ApiResponse({ status: 200, description: 'Stroke data list' })
  async listStrokeData(
    @Query() query: ListAdminStrokeDataQueryDto,
  ): Promise<PaginatedApiSuccess<AdminStrokeDataSetSummary>> {
    return this.adminService.listStrokeData(query);
  }

  /** POST /admin/stroke-data/import — import stroke dataset. */
  @Post('stroke-data/import')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Import stroke dataset (admin only)' })
  @ApiResponse({ status: 201, description: 'Stroke data imported' })
  async importStrokeData(
    @CurrentUser() user: UserProfile,
    @Body() data: ImportStrokeDataRequest,
  ): Promise<ApiSuccess<{ strokeSetId: string }>> {
    const result = await this.strokeDataService.importStrokeData(data);

    await this.auditService.recordStandalone({
      adminUserId: user.id,
      action: 'STROKE_DATA_IMPORT',
      entityId: result.strokeSetId,
      payload: {
        characterId: data.characterId,
        scriptVariant: data.scriptVariant,
        datasetVersion: data.datasetVersion,
        strokeCount: data.strokeCount,
        sourceName: data.source.name,
      },
    });

    return { data: { strokeSetId: result.strokeSetId } };
  }

  /** POST /admin/stroke-data/:id/validate — validate stroke asset. */
  @Post('stroke-data/:id/validate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate stroke asset (admin only)' })
  @ApiParam({ name: 'id', description: 'Stroke set UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Validation completed' })
  @ApiResponse({ status: 404, description: 'Stroke set not found' })
  async validateStrokeData(
    @CurrentUser() user: UserProfile,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccess<ValidateStrokeDataResponse>> {
    const result = await this.strokeDataService.validateStrokeData(id);

    await this.auditService.recordStandalone({
      adminUserId: user.id,
      action: 'STROKE_DATA_VALIDATE',
      entityId: id,
      payload: {
        valid: result.valid,
        issuesCount: result.issues.length,
      },
    });

    return { data: result };
  }

  /** POST /admin/stroke-data/:id/publish — publish immutable version. */
  @Post('stroke-data/:id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish stroke data (admin only)' })
  @ApiParam({ name: 'id', description: 'Stroke set UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Stroke data published' })
  @ApiResponse({ status: 400, description: 'Cannot publish in current state' })
  @ApiResponse({ status: 404, description: 'Stroke set not found' })
  async publishStrokeData(
    @CurrentUser() user: UserProfile,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccess<PublishStrokeDataResponse>> {
    const result = await this.strokeDataService.publishStrokeData(id);

    await this.auditService.recordStandalone({
      adminUserId: user.id,
      action: 'STROKE_DATA_PUBLISH',
      entityId: id,
      payload: {
        datasetVersion: result.datasetVersion,
        publishedAt: result.publishedAt,
      },
    });

    return { data: result };
  }

  // ---------------------------------------------------------------------------
  // Users
  // ---------------------------------------------------------------------------

  /** GET /admin/users — cursor-paginated user account list. */
  @Get('users')
  @ApiOperation({ summary: 'List users (admin only)' })
  @ApiResponse({ status: 200, description: 'User list' })
  async listUsers(
    @Query() query: ListAdminUsersQueryDto,
  ): Promise<PaginatedApiSuccess<AdminUserSummary>> {
    return this.adminService.listUsers(query);
  }

  /** PATCH /admin/users/:id — update user role and/or status. */
  @Patch('users/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update user (admin only)' })
  @ApiParam({ name: 'id', description: 'User UUID', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'User updated' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async updateUser(
    @CurrentUser() user: UserProfile,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminUserDto,
  ): Promise<ApiSuccess<AdminUserSummary>> {
    const result = await this.adminService.updateUser(user.id, id, dto);
    return { data: result };
  }

  // ---------------------------------------------------------------------------
  // Audit logs
  // ---------------------------------------------------------------------------

  /** GET /admin/audit-logs — cursor-paginated audit log listing. */
  @Get('audit-logs')
  @ApiOperation({ summary: 'List admin audit logs (admin only)' })
  @ApiResponse({ status: 200, description: 'Audit log page' })
  async listAuditLogs(
    @Query() query: ListAuditLogsQueryDto,
  ): Promise<PaginatedApiSuccess<AdminAuditLogItem>> {
    try {
      return await this.auditService.list(query);
    } catch (error) {
      if (error instanceof Error && error.name === 'InvalidAuditCursorError') {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Invalid cursor',
        });
      }
      throw error;
    }
  }
}
