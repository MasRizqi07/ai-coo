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
import { CreateProductUseCase } from './application/use-cases/create-product.use-case';
import { GetProductsUseCase } from './application/use-cases/get-products.use-case';
import { RestockProductUseCase } from './application/use-cases/restock-product.use-case';
import { UpdateProductUseCase } from './application/use-cases/update-product.use-case';
import { DeleteProductUseCase } from './application/use-cases/delete-product.use-case';
import {
  IProductRepository,
  PRODUCT_REPOSITORY,
} from './domain/repositories/product.repository.interface';
import { Product } from './domain/entities/product.entity';
import {
  AdjustStockDto,
  CreateProductDto,
  RestockProductDto,
  Role,
  UpdateProductDto,
} from '@ai-coo/shared-types';
import {
  adjustStockSchema,
  createProductSchema,
  restockProductSchema,
  updateProductSchema,
} from '@ai-coo/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { Roles } from '../../common/decorators/roles.decorator';
import { TenantContext } from '../../common/context/tenant-context';

@ApiTags('Products')
@ApiBearerAuth()
@Controller('products')
@UseInterceptors(TenantInterceptor)
export class ProductsController {
  constructor(
    private readonly createProductUseCase: CreateProductUseCase,
    private readonly getProductsUseCase: GetProductsUseCase,
    private readonly restockProductUseCase: RestockProductUseCase,
    private readonly updateProductUseCase: UpdateProductUseCase,
    private readonly deleteProductUseCase: DeleteProductUseCase,
    @Inject(PRODUCT_REPOSITORY)
    private readonly productRepository: IProductRepository,
  ) {}

  private serializeProduct(p: Product) {
    return {
      id: p.id,
      name: p.name,
      sku: p.sku ?? null,
      barcode: p.barcode ?? null,
      unit: p.unit,
      category: p.category || 'Umum',
      price: p.price.amount,
      costPrice: p.costPrice ? p.costPrice.amount : null,
      stockQuantity: p.stockQuantity,
      minStockLevel: p.minStockLevel || 10,
      createdAt: p.props.createdAt,
      updatedAt: p.props.updatedAt,
    };
  }

  @Post()
  @Roles(Role.OWNER)
  @UsePipes(new ZodValidationPipe(createProductSchema))
  @ApiOperation({ summary: 'Create a new product (Owner only)' })
  async create(@Body() dto: CreateProductDto) {
    const product = await this.createProductUseCase.execute({ dto });
    return this.serializeProduct(product);
  }

  @Get('alerts/summary')
  @ApiOperation({ summary: 'Get lightweight critical and low stock counts for navigation shell' })
  async getAlertSummary() {
    if (this.productRepository.getAlertSummary) {
      return this.productRepository.getAlertSummary();
    }
    const products = await this.getProductsUseCase.execute();
    return {
      criticalCount: products.filter((p) => p.stockQuantity <= 5).length,
      lowStockCount: products.filter((p) => p.stockQuantity <= (p.minStockLevel || 10)).length,
      totalActiveProducts: products.length,
    };
  }

  @Get()
  @ApiOperation({
    summary: 'List active products with optional DB-level search and cursor pagination',
  })
  async findAll(
    @Query('limit') limitParam?: string,
    @Query('cursor') cursor?: string,
    @Query('search') search?: string,
    @Query('category') category?: string,
  ) {
    const parsedLimit = limitParam ? Math.max(1, Math.min(Number(limitParam) || 200, 500)) : 200;

    if (this.productRepository.findPaginated) {
      const result = await this.productRepository.findPaginated({
        limit: parsedLimit,
        cursor,
        search,
        category,
      });
      return result.items.map((p) => this.serializeProduct(p));
    }

    const products = await this.getProductsUseCase.execute();
    return products.slice(0, parsedLimit).map((p) => this.serializeProduct(p));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single product details' })
  async findOne(@Param('id') id: string) {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new NotFoundException('Produk tidak ditemukan.');
    }
    return this.serializeProduct(product);
  }

  @Get(':id/movements')
  @ApiOperation({ summary: 'Get immutable inventory stock movement ledger for a product' })
  async getMovements(@Param('id') id: string, @Query('limit') limitParam?: string) {
    if (!this.productRepository.getMovements) {
      return [];
    }
    const limit = limitParam ? Math.max(1, Math.min(Number(limitParam) || 50, 100)) : 50;
    return this.productRepository.getMovements(id, limit);
  }

  @Patch(':id')
  @Roles(Role.OWNER)
  @UsePipes(new ZodValidationPipe(updateProductSchema))
  @ApiOperation({ summary: 'Update product metadata and pricing (Owner only)' })
  async update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    const product = await this.updateProductUseCase.execute({ productId: id, dto });
    return this.serializeProduct(product);
  }

  @Post(':id/restock')
  @Roles(Role.OWNER)
  @UsePipes(new ZodValidationPipe(restockProductSchema))
  @ApiOperation({ summary: 'Atomically increment product stock and log movement (Owner only)' })
  async restock(@Param('id') id: string, @Body() dto: RestockProductDto) {
    const product = await this.restockProductUseCase.execute({ productId: id, dto });
    return this.serializeProduct(product);
  }

  @Post(':id/adjust-stock')
  @Roles(Role.OWNER)
  @UsePipes(new ZodValidationPipe(adjustStockSchema))
  @ApiOperation({ summary: 'Perform stock opname or manual stock adjustment (Owner only)' })
  async adjustStock(@Param('id') id: string, @Body() dto: AdjustStockDto) {
    if (!this.productRepository.adjustStockAtomic) {
      throw new NotFoundException('Fitur penyesuaian stok tidak tersedia.');
    }
    const product = await this.productRepository.adjustStockAtomic(
      id,
      dto.newQuantity,
      dto.type,
      dto.notes,
      TenantContext.getUserId(),
    );
    if (!product) {
      throw new NotFoundException('Produk tidak ditemukan.');
    }
    return this.serializeProduct(product);
  }

  @Delete(':id')
  @Roles(Role.OWNER)
  @ApiOperation({ summary: 'Soft-delete a product (Owner only)' })
  async remove(@Param('id') id: string) {
    await this.deleteProductUseCase.execute(id);
    return { success: true };
  }
}
