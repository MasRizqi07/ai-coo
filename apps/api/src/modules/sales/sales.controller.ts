import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Inject,
  NotFoundException,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { CreateSaleUseCase } from './application/use-cases/create-sale.use-case';
import { GetSalesUseCase } from './application/use-cases/get-sales.use-case';
import { VoidSaleUseCase } from './application/use-cases/void-sale.use-case';
import { SettleKasbonUseCase } from './application/use-cases/settle-kasbon.use-case';
import { ISaleRepository, SALE_REPOSITORY } from './domain/repositories/sale.repository.interface';
import {
  CreateSaleDto,
  PaymentMethod,
  Role,
  SaleStatus,
  SettleKasbonDto,
  VoidSaleDto,
} from '@ai-coo/shared-types';
import { createSaleSchema, settleKasbonSchema, voidSaleSchema } from '@ai-coo/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { Roles } from '../../common/decorators/roles.decorator';
import { Sale } from './domain/entities/sale.entity';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('Sales')
@ApiBearerAuth()
@UseInterceptors(TenantInterceptor)
@Controller('sales')
export class SalesController {
  constructor(
    private readonly createSaleUseCase: CreateSaleUseCase,
    private readonly getSalesUseCase: GetSalesUseCase,
    private readonly voidSaleUseCase: VoidSaleUseCase,
    private readonly settleKasbonUseCase: SettleKasbonUseCase,
    @Inject(SALE_REPOSITORY)
    private readonly saleRepository: ISaleRepository,
  ) {}

  private serializeSale(sale: Sale) {
    return {
      id: sale.id,
      receiptNumber: sale.receiptNumber ?? null,
      subtotalAmount: sale.subtotalAmount ?? sale.amount,
      discountAmount: sale.discountAmount,
      taxAmount: sale.taxAmount,
      amount: sale.amount,
      paymentMethod: sale.paymentMethod,
      status: sale.status,
      paymentStatus: sale.paymentStatus,
      paidAmount: sale.paidAmount,
      changeAmount: sale.changeAmount,
      dueDate: sale.dueDate,
      voidedAt: sale.voidedAt,
      voidReason: sale.voidReason,
      shiftId: sale.shiftId,
      cashierId: sale.cashierId ?? null,
      cashierName: sale.cashierName ?? null,
      notes: sale.notes,
      date: sale.date,
      customerId: sale.customerId,
      customer: sale.props.customer,
      items: sale.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        quantity: item.quantity,
        priceAtSale: item.priceAtSale,
        costAtSale: item.costAtSale ?? null,
        product: item.productName ? { name: item.productName } : null,
      })),
      kasbonPayments: sale.kasbonPayments,
    };
  }

  @Post()
  @UsePipes(new ZodValidationPipe(createSaleSchema))
  @ApiOperation({ summary: 'Create a new atomic sale transaction' })
  @ApiResponse({ status: 201, description: 'Sale created successfully.' })
  async create(@Body() createSaleDto: CreateSaleDto) {
    const sale = await this.createSaleUseCase.execute({ dto: createSaleDto });
    return this.serializeSale(sale);
  }

  @Get()
  @ApiOperation({ summary: 'Get sales transactions with DB-level pagination and filters' })
  async findAll(
    @Query('limit') limitParam?: string,
    @Query('cursor') cursor?: string,
    @Query('search') search?: string,
    @Query('paymentMethod') paymentMethod?: PaymentMethod,
    @Query('status') status?: SaleStatus,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    const parsedLimit = limitParam ? Math.max(1, Math.min(Number(limitParam) || 100, 500)) : 100;

    if (this.saleRepository.findPaginated) {
      const result = await this.saleRepository.findPaginated({
        limit: parsedLimit,
        cursor,
        search,
        paymentMethod,
        status,
        dateFrom: dateFrom && !Number.isNaN(Date.parse(dateFrom)) ? new Date(dateFrom) : undefined,
        dateTo: dateTo && !Number.isNaN(Date.parse(dateTo)) ? new Date(dateTo) : undefined,
      });
      return result.items.map((sale) => this.serializeSale(sale));
    }

    const sales = await this.getSalesUseCase.execute();
    return sales.slice(0, parsedLimit).map((sale) => this.serializeSale(sale));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single sale receipt detail' })
  async findOne(@Param('id') id: string) {
    const sale = await this.saleRepository.findById(id);
    if (!sale) {
      throw new NotFoundException('Transaksi tidak ditemukan.');
    }
    return this.serializeSale(sale);
  }

  @Post(':id/void')
  @Roles(Role.OWNER)
  @UsePipes(new ZodValidationPipe(voidSaleSchema))
  @ApiOperation({ summary: 'Void a completed sale and atomically restore stock (Owner only)' })
  async voidSale(@Param('id') id: string, @Body() dto: VoidSaleDto) {
    const sale = await this.voidSaleUseCase.execute(id, dto.reason);
    return this.serializeSale(sale);
  }

  @Post(':id/settle-kasbon')
  @UsePipes(new ZodValidationPipe(settleKasbonSchema))
  @ApiOperation({ summary: 'Record a full or partial payment against a Kasbon receivable' })
  async settleKasbon(@Param('id') id: string, @Body() dto: SettleKasbonDto) {
    const sale = await this.settleKasbonUseCase.execute(id, dto);
    return this.serializeSale(sale);
  }
}
