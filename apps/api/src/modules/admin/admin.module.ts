import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminAuditService } from './admin-audit.service';
import { AuthModule } from '../auth/auth.module';
import { StrokeDataModule } from '../stroke-data/stroke-data.module';

/**
 * Admin Module (PRD sections 20.9, 29.1-29.3).
 *
 * Role-protected CMS endpoints for character/lesson management, stroke-data
 * import/validate/publish (delegated to StrokeDataService), and audit log
 * retrieval. All routes are guarded by SessionAuthGuard + AdminGuard at the
 * controller level.
 *
 * Imports:
 * - AuthModule: exports SessionAuthGuard for the controller guard chain.
 * - StrokeDataModule: exports StrokeDataService for stroke-data delegation.
 */
@Module({
  imports: [AuthModule, StrokeDataModule],
  controllers: [AdminController],
  providers: [AdminService, AdminAuditService],
  exports: [AdminService, AdminAuditService],
})
export class AdminModule {}
