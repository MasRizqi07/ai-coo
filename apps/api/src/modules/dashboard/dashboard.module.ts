import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { ProjectionRebuilderService } from './projection-rebuilder.service';

@Module({
  controllers: [DashboardController],
  providers: [DashboardService, ProjectionRebuilderService],
  exports: [ProjectionRebuilderService],
})
export class DashboardModule {}
