import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

/**
 * Users Module (PRD section 18.3).
 * Owns the current-profile surface: GET/PATCH /users/me plus the focused
 * preferred language/script settings endpoints. Moved out of AuthModule so
 * authentication stays limited to register/login/logout/refresh.
 */
@Module({
  imports: [AuthModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
