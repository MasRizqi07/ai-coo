import { Controller, Get, Post, Query, Req, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { ProjectionRebuilderService } from './projection-rebuilder.service';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { AuthenticatedRequest } from '../../common/types/authenticated-request.interface';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@ai-coo/shared-types';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
@Roles(Role.OWNER)
@UseInterceptors(TenantInterceptor)
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly projectionRebuilder: ProjectionRebuilderService,
  ) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get executive operational KPIs, active shift, and overdue kasbon' })
  async getStats(@Req() req: AuthenticatedRequest) {
    return this.dashboardService.getStats(req.user.companyId);
  }

  @Get('charts')
  @ApiOperation({ summary: 'Get WIB daily revenue, profit, and expense trend (7, 14, or 30 days)' })
  async getCharts(@Req() req: AuthenticatedRequest, @Query('days') daysParam?: string) {
    const days = daysParam ? Number(daysParam) : 7;
    return this.dashboardService.getCharts(req.user.companyId, days);
  }

  @Post('projections/rebuild')
  @ApiOperation({
    summary: 'Rebuild tenant CQRS read-model projections from raw ledgers (Owner only)',
  })
  async rebuildProjections(@Req() req: AuthenticatedRequest) {
    return this.projectionRebuilder.rebuildForCompany(req.user.companyId, req.user.sub);
  }
}
