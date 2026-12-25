import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateTeamMemberDto,
  ResetTeamPasswordDto,
  Role,
  UpdateTeamMemberDto,
} from '@ai-coo/shared-types';
import {
  createTeamMemberSchema,
  resetTeamPasswordSchema,
  updateTeamMemberSchema,
} from '@ai-coo/validation';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthenticatedRequest } from '../../common/types/authenticated-request.interface';
import { TeamService } from './team.service';

@ApiTags('Team')
@ApiBearerAuth()
@Roles(Role.OWNER)
@UseInterceptors(TenantInterceptor)
@Controller('team')
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Get()
  @ApiOperation({ summary: 'List all team members for the current store (Owner only)' })
  async list(@Req() req: AuthenticatedRequest) {
    return this.teamService.listMembers(req.user.companyId);
  }

  @Post()
  @UsePipes(new ZodValidationPipe(createTeamMemberSchema))
  @ApiOperation({ summary: 'Create a new cashier/staff account (Owner only)' })
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateTeamMemberDto) {
    return this.teamService.createMember(req.user.companyId, req.user.sub, dto);
  }

  @Patch(':id')
  @UsePipes(new ZodValidationPipe(updateTeamMemberSchema))
  @ApiOperation({ summary: 'Update team member role or active status (Owner only)' })
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateTeamMemberDto,
  ) {
    return this.teamService.updateMember(req.user.companyId, req.user.sub, id, dto);
  }

  @Post(':id/reset-password')
  @UsePipes(new ZodValidationPipe(resetTeamPasswordSchema))
  @ApiOperation({ summary: 'Reset a team member password (Owner only)' })
  async resetPassword(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ResetTeamPasswordDto,
  ) {
    return this.teamService.resetPassword(req.user.companyId, req.user.sub, id, dto);
  }
}
