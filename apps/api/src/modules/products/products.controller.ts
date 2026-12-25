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
import { CreateProductUseCase } from './application/use-cases/create-product.use-case';
import { GetProductsUseCase } from './application/use-cases/get-products.use-case';
import { RestockProductUseCase } from './application/use-cases/restock-product.use-case';
import { UpdateProductUseCase } from './application/use-cases/update-product.use-case';
import { DeleteProductUseCase } from './application/use-cases/delete-product.use-case';
import { CreateProductDto, RestockProductDto, Role, UpdateProductDto } from '@ai-coo/shared-types';
import { createProductSchema, restockProductSchema, updateProductSchema } from '@ai-coo/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('products')
@UseInterceptors(TenantInterceptor)
export class ProductsController {
  constructor(
    private readonly createProductUseCase: CreateProductUseCase,
    private readonly getProductsUseCase: GetProductsUseCase,
    private readonly restockProductUseCase: RestockProductUseCase,
    private readonly updateProductUseCase: UpdateProductUseCase,
    private readonly deleteProductUseCase: DeleteProductUseCase,
  ) {}

  @Post()
  @UsePipes(new ZodValidationPipe(createProductSchema))
  async create(@Body() dto: CreateProductDto) {
    const product = await this.createProductUseCase.execute({ dto });

    return {
      id: product.id,
      name: product.name,
      sku: product.sku ?? null,
      category: product.category || 'Umum',
      price: product.price.amount,
      costPrice: product.costPrice ? product.costPrice.amount : null,
      stockQuantity: product.stockQuantity,
      minStockLevel: product.minStockLevel,
      createdAt: product.props.createdAt,
    };
  }

  @Get()
  async findAll(@Query('limit') limitParam?: string) {
    const products = await this.getProductsUseCase.execute();
    const limit = limitParam ? Math.max(1, Math.min(Number(limitParam) || 200, 500)) : undefined;
    const sliced = limit ? products.slice(0, limit) : products;

    return sliced.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku ?? null,
      category: p.category || 'Umum',
      price: p.price.amount,
      costPrice: p.costPrice ? p.costPrice.amount : null,
      stockQuantity: p.stockQuantity,
      minStockLevel: p.minStockLevel || 10,
      createdAt: p.props.createdAt,
      updatedAt: p.props.updatedAt,
    }));
  }

  @Patch(':id')
  @UsePipes(new ZodValidationPipe(updateProductSchema))
  async update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    const product = await this.updateProductUseCase.execute({ productId: id, dto });

    return {
      id: product.id,
      name: product.name,
      sku: product.sku ?? null,
      category: product.category || 'Umum',
      price: product.price.amount,
      costPrice: product.costPrice ? product.costPrice.amount : null,
      stockQuantity: product.stockQuantity,
      minStockLevel: product.minStockLevel,
      updatedAt: product.props.updatedAt,
    };
  }

  @Post(':id/restock')
  @UsePipes(new ZodValidationPipe(restockProductSchema))
  async restock(@Param('id') id: string, @Body() dto: RestockProductDto) {
    const product = await this.restockProductUseCase.execute({ productId: id, dto });

    return {
      id: product.id,
      name: product.name,
      stockQuantity: product.stockQuantity,
    };
  }

  @Delete(':id')
  @Roles(Role.OWNER)
  async remove(@Param('id') id: string) {
    await this.deleteProductUseCase.execute(id);
    return { success: true };
  }
}
