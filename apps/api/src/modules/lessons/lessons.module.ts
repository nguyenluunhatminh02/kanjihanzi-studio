import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LessonsController } from './lessons.controller';
import { LessonsService } from './lessons.service';

/**
 * Lessons Module (PRD section 18.3, 20.3).
 * Write-side lesson routes (POST /lessons/:id/complete). Read-side lesson
 * detail stays in the levels module.
 */
@Module({
  imports: [AuthModule],
  controllers: [LessonsController],
  providers: [LessonsService],
  exports: [LessonsService],
})
export class LessonsModule {}
