import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import type { AdminUserStatus } from '@kanjihanzi/shared';

/**
 * PATCH /admin/users/:id body (PRD sections 22.2, 29.3).
 * Role changes and enable/disable are recorded in the audit log.
 */
export class UpdateAdminUserDto {
  @ApiPropertyOptional({
    description: 'User role',
    enum: ['USER', 'ADMIN'],
  })
  @IsOptional()
  @IsIn(['USER', 'ADMIN'])
  role?: 'USER' | 'ADMIN';

  @ApiPropertyOptional({
    description: 'Account status',
    enum: ['ACTIVE', 'DISABLED'],
  })
  @IsOptional()
  @IsIn(['ACTIVE', 'DISABLED'])
  status?: AdminUserStatus;
}
