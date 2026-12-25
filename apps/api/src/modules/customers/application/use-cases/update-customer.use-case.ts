import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { Customer } from '../../domain/entities/customer.entity';
import {
  ICustomerRepository,
  CUSTOMER_REPOSITORY,
} from '../../domain/repositories/customer.repository.interface';
import { UpdateCustomerDto } from '@ai-coo/shared-types';
import { IndonesianPhone } from '../../../../common/domain/value-objects/indonesian-phone.vo';

export interface UpdateCustomerCommand {
  customerId: string;
  dto: UpdateCustomerDto;
}

@Injectable()
export class UpdateCustomerUseCase {
  constructor(
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customerRepository: ICustomerRepository,
  ) {}

  async execute(command: UpdateCustomerCommand): Promise<Customer> {
    if (this.customerRepository.updateDetailsAtomic) {
      const updated = await this.customerRepository.updateDetailsAtomic(
        command.customerId,
        command.dto,
      );
      if (!updated) {
        throw new NotFoundException(`Pelanggan ${command.customerId} tidak ditemukan`);
      }
      return updated;
    }

    const customer = await this.customerRepository.findById(command.customerId);
    if (!customer) {
      throw new NotFoundException(`Customer ${command.customerId} not found`);
    }

    customer.updateDetails({
      name: command.dto.name,
      clearPhone: command.dto.phone === '',
      phone:
        command.dto.phone && command.dto.phone.length > 0
          ? IndonesianPhone.create(command.dto.phone)
          : undefined,
      clearEmail: command.dto.email === '',
      email: command.dto.email && command.dto.email.length > 0 ? command.dto.email : undefined,
      clearAddress: command.dto.address === '',
      address:
        command.dto.address && command.dto.address.length > 0 ? command.dto.address : undefined,
    });

    await this.customerRepository.save(customer);
    return customer;
  }
}
