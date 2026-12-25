import { Controller, Get, Post, Body, Req, UseInterceptors, UsePipes } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CloseShiftDto, OpenShiftDto, Role } from '@ai-coo/shared-types';
import { closeShiftSchema, openShiftSchema } from '@ai-coo/validation';
import { ShiftsService } from './shifts.service';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedRequest } from '../../common/types/authenticated-request.interface';

@ApiTags('Shifts')
@ApiBearerAuth()
@UseInterceptors(TenantInterceptor)
@Controller('shifts')
export class ShiftsController {
  constructor(private readonly shiftsService: ShiftsService) {}

  @Get('current')
  @ApiOperation({ summary: 'Get currently open cashier shift with real cash/non-cash Z-Report' })
  async getCurrent(@Req() req: AuthenticatedRequest) {
    return this.shiftsService.getCurrentShift(req.user.companyId, req.user.sub);
  }

  @Get()
  @Roles(Role.OWNER)
  @ApiOperation({ summary: 'Get shift Z-Report history (Owner only)' })
  async getHistory(@Req() req: AuthenticatedRequest) {
    return this.shiftsService.getHistory(req.user.companyId);
  }

  @Post('open')
  @UsePipes(new ZodValidationPipe(openShiftSchema))
  @ApiOperation({ summary: 'Open a new cashier shift with initial cash float' })
  async open(@Req() req: AuthenticatedRequest, @Body() dto: OpenShiftDto) {
    return this.shiftsService.openShift(req.user.companyId, req.user.sub, dto);
  }

  @Post('close')
  @UsePipes(new ZodValidationPipe(closeShiftSchema))
  @ApiOperation({ summary: 'Close active shift and save Z-Report discrepancy to PostgreSQL' })
  async close(@Req() req: AuthenticatedRequest, @Body() dto: CloseShiftDto) {
    return this.shiftsService.closeShift(req.user.companyId, req.user.sub, req.user.role, dto);
  }
}
