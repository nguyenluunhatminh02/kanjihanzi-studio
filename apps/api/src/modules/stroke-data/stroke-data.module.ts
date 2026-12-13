import { Module } from '@nestjs/common';
import { StrokeDataController } from './stroke-data.controller';
import { StrokeAssetController } from './stroke-asset.controller';
import { StrokeDataService } from './stroke-data.service';
import { StrokeDataRepository } from './stroke-data.repository';
import { StrokeDataValidator } from './stroke-data.validator';

/**
 * Stroke Data Module (PRD section 18.3).
 * Manages stroke asset metadata, dataset versions, source/licensing metadata,
 * and data validation/publication workflows.
 */
@Module({
  controllers: [StrokeDataController, StrokeAssetController],
  providers: [StrokeDataService, StrokeDataRepository, StrokeDataValidator],
  exports: [StrokeDataService],
})
export class StrokeDataModule {}
