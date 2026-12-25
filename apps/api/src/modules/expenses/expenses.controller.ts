import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateExpenseDto, ExpenseCategory, Role } from '@ai-coo/shared-types';
import { createExpenseSchema } from '@ai-coo/validation';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthenticatedRequest } from '../../common/types/authenticated-request.interface';
import { ExpensesService } from './expenses.service';

@ApiTags('Expenses')
@ApiBearerAuth()
@UseInterceptors(TenantInterceptor)
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get()
  @ApiOperation({ summary: 'List daily operational expenses for the store' })
  async list(
    @Req() req: AuthenticatedRequest,
    @Query('limit') limitParam?: string,
    @Query('category') category?: ExpenseCategory,
    @Query('search') search?: string,
  ) {
    const limit = limitParam ? Number(limitParam) : 100;
    return this.expensesService.list(req.user.companyId, { limit, category, search });
  }

  @Post()
  @UsePipes(new ZodValidationPipe(createExpenseSchema))
  @ApiOperation({ summary: 'Record a daily operational expense (OpEx)' })
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateExpenseDto) {
    return this.expensesService.create(req.user.companyId, req.user.sub, dto);
  }

  @Delete(':id')
  @Roles(Role.OWNER)
  @ApiOperation({ summary: 'Soft-delete an expense and reverse cashflow projection (Owner only)' })
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.expensesService.remove(req.user.companyId, req.user.sub, id);
  }
}
