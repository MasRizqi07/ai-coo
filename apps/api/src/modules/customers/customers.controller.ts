import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Inject,
  NotFoundException,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateCustomerUseCase } from './application/use-cases/create-customer.use-case';
import { GetCustomersUseCase } from './application/use-cases/get-customers.use-case';
import { UpdateCustomerUseCase } from './application/use-cases/update-customer.use-case';
import { DeleteCustomerUseCase } from './application/use-cases/delete-customer.use-case';
import {
  CUSTOMER_REPOSITORY,
  ICustomerRepository,
} from './domain/repositories/customer.repository.interface';
import { Customer } from './domain/entities/customer.entity';
import { CreateCustomerDto, Role, UpdateCustomerDto } from '@ai-coo/shared-types';
import { createCustomerSchema, updateCustomerSchema } from '@ai-coo/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Customers')
@ApiBearerAuth()
@Controller('customers')
@UseInterceptors(TenantInterceptor)
export class CustomersController {
  constructor(
    private readonly createCustomerUseCase: CreateCustomerUseCase,
    private readonly getCustomersUseCase: GetCustomersUseCase,
    private readonly updateCustomerUseCase: UpdateCustomerUseCase,
    private readonly deleteCustomerUseCase: DeleteCustomerUseCase,
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customerRepository: ICustomerRepository,
  ) {}

  private serializeCustomer(c: Customer) {
    return {
      id: c.id,
      name: c.name,
      phone: c.phone?.value ?? null,
      email: c.email ?? null,
      address: c.address ?? null,
      totalSpent: c.totalSpent.amount,
      kasbonBalance: c.kasbonBalance.amount,
      lastPurchaseAt: c.lastPurchaseAt ?? null,
      createdAt: c.props.createdAt,
    };
  }

  @Post()
  @UsePipes(new ZodValidationPipe(createCustomerSchema))
  @ApiOperation({ summary: 'Register a new CRM customer' })
  async create(@Body() dto: CreateCustomerDto) {
    const customer = await this.createCustomerUseCase.execute({ dto });
    return this.serializeCustomer(customer);
  }

  @Get()
  @ApiOperation({
    summary: 'List CRM customers with optional search, kasbon filter, and pagination',
  })
  async findAll(
    @Query('limit') limitParam?: string,
    @Query('cursor') cursor?: string,
    @Query('search') search?: string,
    @Query('hasKasbon') hasKasbon?: string,
  ) {
    const parsedLimit = limitParam ? Math.max(1, Math.min(Number(limitParam) || 200, 500)) : 200;

    if (this.customerRepository.findPaginated) {
      const result = await this.customerRepository.findPaginated({
        limit: parsedLimit,
        cursor,
        search,
        hasKasbon: hasKasbon === 'true',
      });
      return result.items.map((c) => this.serializeCustomer(c));
    }

    const customers = await this.getCustomersUseCase.execute();
    return customers.slice(0, parsedLimit).map((c) => this.serializeCustomer(c));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single CRM customer profile' })
  async findOne(@Param('id') id: string) {
    const customer = await this.customerRepository.findById(id);
    if (!customer) {
      throw new NotFoundException('Pelanggan tidak ditemukan.');
    }
    return this.serializeCustomer(customer);
  }

  @Patch(':id')
  @UsePipes(new ZodValidationPipe(updateCustomerSchema))
  @ApiOperation({ summary: 'Update CRM customer details without overwriting balances' })
  async update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    const customer = await this.updateCustomerUseCase.execute({ customerId: id, dto });
    return this.serializeCustomer(customer);
  }

  @Delete(':id')
  @Roles(Role.OWNER)
  @ApiOperation({ summary: 'Soft-delete a customer with zero unpaid kasbon (Owner only)' })
  async remove(@Param('id') id: string) {
    await this.deleteCustomerUseCase.execute(id);
    return { success: true };
  }
}
