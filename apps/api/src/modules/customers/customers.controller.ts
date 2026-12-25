import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { CreateCustomerUseCase } from './application/use-cases/create-customer.use-case';
import { GetCustomersUseCase } from './application/use-cases/get-customers.use-case';
import { UpdateCustomerUseCase } from './application/use-cases/update-customer.use-case';
import { DeleteCustomerUseCase } from './application/use-cases/delete-customer.use-case';
import { CreateCustomerDto, Role, UpdateCustomerDto } from '@ai-coo/shared-types';
import { createCustomerSchema, updateCustomerSchema } from '@ai-coo/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('customers')
@UseInterceptors(TenantInterceptor)
export class CustomersController {
  constructor(
    private readonly createCustomerUseCase: CreateCustomerUseCase,
    private readonly getCustomersUseCase: GetCustomersUseCase,
    private readonly updateCustomerUseCase: UpdateCustomerUseCase,
    private readonly deleteCustomerUseCase: DeleteCustomerUseCase,
  ) {}

  @Post()
  @UsePipes(new ZodValidationPipe(createCustomerSchema))
  async create(@Body() dto: CreateCustomerDto) {
    const customer = await this.createCustomerUseCase.execute({ dto });

    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone?.value ?? null,
      email: customer.email ?? null,
      address: customer.address ?? null,
      totalSpent: customer.totalSpent.amount,
      kasbonBalance: customer.kasbonBalance.amount,
      lastPurchaseAt: customer.lastPurchaseAt ?? null,
      createdAt: customer.props.createdAt,
    };
  }

  @Get()
  async findAll(@Query('limit') limitParam?: string) {
    const customers = await this.getCustomersUseCase.execute();
    const limit = limitParam ? Math.max(1, Math.min(Number(limitParam) || 200, 500)) : undefined;
    const sliced = limit ? customers.slice(0, limit) : customers;

    return sliced.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone?.value ?? null,
      email: c.email ?? null,
      address: c.address ?? null,
      totalSpent: c.totalSpent.amount,
      kasbonBalance: c.kasbonBalance.amount,
      lastPurchaseAt: c.lastPurchaseAt ?? null,
      createdAt: c.props.createdAt,
    }));
  }

  @Patch(':id')
  @UsePipes(new ZodValidationPipe(updateCustomerSchema))
  async update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    const customer = await this.updateCustomerUseCase.execute({ customerId: id, dto });

    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone?.value ?? null,
      email: customer.email ?? null,
      address: customer.address ?? null,
      totalSpent: customer.totalSpent.amount,
      kasbonBalance: customer.kasbonBalance.amount,
      lastPurchaseAt: customer.lastPurchaseAt ?? null,
      createdAt: customer.props.createdAt,
    };
  }

  @Delete(':id')
  @Roles(Role.OWNER)
  async remove(@Param('id') id: string) {
    await this.deleteCustomerUseCase.execute(id);
    return { success: true };
  }
}
