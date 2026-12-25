import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { Product } from '../../domain/entities/product.entity';
import {
  IProductRepository,
  PRODUCT_REPOSITORY,
} from '../../domain/repositories/product.repository.interface';
import { UpdateProductDto } from '@ai-coo/shared-types';
import { Money } from '../../../../common/domain/value-objects/money.vo';

export interface UpdateProductCommand {
  productId: string;
  dto: UpdateProductDto;
}

@Injectable()
export class UpdateProductUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly productRepository: IProductRepository,
  ) {}

  async execute(command: UpdateProductCommand): Promise<Product> {
    if (this.productRepository.updateDetailsAtomic) {
      const updated = await this.productRepository.updateDetailsAtomic(
        command.productId,
        command.dto,
      );
      if (!updated) {
        throw new NotFoundException(`Produk ${command.productId} tidak ditemukan`);
      }
      return updated;
    }

    const product = await this.productRepository.findById(command.productId);
    if (!product) {
      throw new NotFoundException(`Product ${command.productId} not found`);
    }

    product.updateDetails({
      name: command.dto.name,
      sku: command.dto.sku,
      barcode: command.dto.barcode,
      unit: command.dto.unit,
      category: command.dto.category,
      price: command.dto.price !== undefined ? Money.create(command.dto.price) : undefined,
      costPrice:
        command.dto.costPrice === undefined
          ? undefined
          : command.dto.costPrice === null
            ? null
            : Money.create(command.dto.costPrice),
      minStockLevel: command.dto.minStockLevel,
    });

    await this.productRepository.save(product);
    return product;
  }
}
