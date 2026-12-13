import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

/**
 * Health check module. Registered in AppModule so /health and /health/ready
 * are available for liveness and readiness probes.
 */
@Module({
  controllers: [HealthController],
})
export class HealthModule {}
