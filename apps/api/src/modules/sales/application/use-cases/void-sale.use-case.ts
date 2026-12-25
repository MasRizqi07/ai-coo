import { Injectable, Inject } from '@nestjs/common';
import { Sale } from '../../domain/entities/sale.entity';
import {
  ISaleRepository,
  SALE_REPOSITORY,
} from '../../domain/repositories/sale.repository.interface';

@Injectable()
export class VoidSaleUseCase {
  constructor(
    @Inject(SALE_REPOSITORY)
    private readonly saleRepository: ISaleRepository,
  ) {}

  async execute(saleId: string, reason: string): Promise<Sale> {
    return this.saleRepository.voidSale(saleId, reason);
  }
}
