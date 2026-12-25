import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Role, UpdateInsightActionStatusDto } from '@ai-coo/shared-types';
import { updateInsightActionStatusSchema } from '@ai-coo/validation';
import { TenantInterceptor } from '../../../../common/interceptors/tenant.interceptor';
import { Roles } from '../../../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../../../common/pipes/zod-validation.pipe';
import { GenerateInsightsUseCase } from '../../application/use-cases/generate-insights.use-case';
import { AuthenticatedRequest } from '../../../../common/types/authenticated-request.interface';

@ApiTags('AI Insights')
@ApiBearerAuth()
@Roles(Role.OWNER)
@UseInterceptors(TenantInterceptor)
@Controller('ai-insights')
export class AiInsightsController {
  constructor(private readonly generateInsightsUseCase: GenerateInsightsUseCase) {}

  @Get('latest')
  @ApiOperation({
    summary: 'Get latest cached or persisted AI Operations Insight (zero LLM call on GET)',
  })
  @ApiResponse({ status: 200, description: 'AI Insight retrieved successfully.' })
  async getLatest(@Req() req: AuthenticatedRequest) {
    return this.generateInsightsUseCase.getLatest(req.user.companyId);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Trigger rate-limited fresh AI Operations Insight generation' })
  @ApiResponse({ status: 201, description: 'Fresh AI Insight generated successfully.' })
  async generate(@Req() req: AuthenticatedRequest) {
    return this.generateInsightsUseCase.generateManual(req.user.companyId);
  }

  @Get('history')
  @ApiOperation({ summary: 'Get historical archive of AI Insights (default 14 days)' })
  async getHistory(@Req() req: AuthenticatedRequest, @Query('limit') limitParam?: string) {
    const limit = limitParam ? Number(limitParam) : 14;
    return this.generateInsightsUseCase.getHistory(req.user.companyId, limit);
  }

  @Get('velocity')
  @ApiOperation({
    summary: 'Get fast-moving product velocity statistics from CQRS projection (30 days)',
  })
  async getVelocity(@Req() req: AuthenticatedRequest) {
    return this.generateInsightsUseCase.getProductVelocity(req.user.companyId);
  }

  @Patch(':insightId/actions/:actionIndex')
  @UsePipes(new ZodValidationPipe(updateInsightActionStatusSchema))
  @ApiOperation({ summary: 'Persist completion status of an AI tactical action item' })
  async updateActionStatus(
    @Req() req: AuthenticatedRequest,
    @Param('insightId') insightId: string,
    @Param('actionIndex', ParseIntPipe) actionIndex: number,
    @Body() dto: UpdateInsightActionStatusDto,
  ) {
    return this.generateInsightsUseCase.updateActionStatus(
      req.user.companyId,
      insightId,
      actionIndex,
      dto.status,
      req.user.sub,
      dto.notes,
    );
  }
}
