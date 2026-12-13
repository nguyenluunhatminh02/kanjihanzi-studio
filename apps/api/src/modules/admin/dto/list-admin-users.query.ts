import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import type { AdminUserStatus } from '@kanjihanzi/shared';

/**
 * Query DTO for GET /admin/users (PRD sections 22.2, 20.10).
 * Cursor-paginated user account list with search and filters.
 */
export class ListAdminUsersQueryDto {
  @ApiPropertyOptional({
    description: 'Role filter',
    enum: ['USER', 'ADMIN'],
  })
  @IsOptional()
  @IsIn(['USER', 'ADMIN'])
  role?: 'USER' | 'ADMIN';

  @ApiPropertyOptional({
    description: 'Account status filter',
    enum: ['ACTIVE', 'DISABLED'],
  })
  @IsOptional()
  @IsIn(['ACTIVE', 'DISABLED'])
  status?: AdminUserStatus;

  @ApiPropertyOptional({
    description: 'Free-text search over email or display name',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({
    description: 'Page size (default 20, max 100)',
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque cursor returned as page.nextCursor',
  })
  @IsOptional()
  @IsString()
  cursor?: string;
}
