import { Controller, Get, Patch, Post, Body, Req, UseInterceptors, UsePipes } from '@nestjs/common';
import { CompaniesService } from './companies.service';
import { Role, UpdateCompanyDto } from '@ai-coo/shared-types';
import { updateCompanySchema } from '@ai-coo/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../../common/types/authenticated-request.interface';

@ApiTags('Companies')
@ApiBearerAuth()
@UseInterceptors(TenantInterceptor)
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get current company profile and operational settings' })
  async getProfile(@Req() req: AuthenticatedRequest) {
    return this.companiesService.getProfile(req.user.companyId);
  }

  @Patch('profile')
  @Roles(Role.OWNER)
  @UsePipes(new ZodValidationPipe(updateCompanySchema))
  @ApiOperation({ summary: 'Update company profile and receipt settings (Owner only)' })
  async updateProfile(@Req() req: AuthenticatedRequest, @Body() dto: UpdateCompanyDto) {
    return this.companiesService.updateProfile(req.user.companyId, dto);
  }

  @Post('onboarding/complete')
  @Roles(Role.OWNER)
  @ApiOperation({ summary: 'Mark initial store onboarding as completed in database' })
  async completeOnboarding(@Req() req: AuthenticatedRequest) {
    return this.companiesService.completeOnboarding(req.user.companyId);
  }
}
