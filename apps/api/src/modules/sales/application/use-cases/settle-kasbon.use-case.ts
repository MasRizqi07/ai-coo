import { Injectable, Inject } from '@nestjs/common';
import { PaymentMethod, SettleKasbonDto } from '@ai-coo/shared-types';
import { Sale } from '../../domain/entities/sale.entity';
import {
  ISaleRepository,
  SALE_REPOSITORY,
} from '../../domain/repositories/sale.repository.interface';

@Injectable()
export class SettleKasbonUseCase {
  constructor(
    @Inject(SALE_REPOSITORY)
    private readonly saleRepository: ISaleRepository,
  ) {}

  async execute(saleId: string, dto: SettleKasbonDto): Promise<Sale> {
    return this.saleRepository.settleKasbon(
      saleId,
      dto.amount,
      dto.paymentMethod ?? PaymentMethod.CASH,
      dto.notes,
    );
  }
}
