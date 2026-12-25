import { Controller, Get, Query, Req, UseInterceptors } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { AuthenticatedRequest } from '../../common/types/authenticated-request.interface';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@ai-coo/shared-types';

@Controller('dashboard')
@Roles(Role.OWNER)
@UseInterceptors(TenantInterceptor)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  async getStats(@Req() req: AuthenticatedRequest) {
    return this.dashboardService.getStats(req.user.companyId);
  }

  @Get('charts')
  async getCharts(@Req() req: AuthenticatedRequest, @Query('days') daysParam?: string) {
    const days = daysParam ? Number(daysParam) : 7;
    return this.dashboardService.getCharts(req.user.companyId, days);
  }
}
