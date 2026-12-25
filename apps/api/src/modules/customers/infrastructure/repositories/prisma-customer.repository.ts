import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../common/prisma/prisma.service';
import { Customer as PrismaCustomer } from '@ai-coo/database';
import { ICustomerRepository } from '../../domain/repositories/customer.repository.interface';
import { Customer } from '../../domain/entities/customer.entity';
import { IndonesianPhone } from '../../../../common/domain/value-objects/indonesian-phone.vo';
import { Money } from '../../../../common/domain/value-objects/money.vo';
import { TenantContext } from '../../../../common/context/tenant-context';

@Injectable()
export class PrismaCustomerRepository implements ICustomerRepository {
  constructor(private readonly prisma: PrismaService) {}

  private get companyId(): string {
    const companyId = TenantContext.getCompanyId();
    if (!companyId) {
      throw new Error('Tenant context missing from database query');
    }
    return companyId;
  }

  private mapToDomain = (record: PrismaCustomer): Customer => {
    return Customer.create(
      {
        companyId: record.companyId,
        name: record.name,
        phone: record.phone ? IndonesianPhone.create(record.phone) : undefined,
        email: record.email ?? undefined,
        address: record.address ?? undefined,
        totalSpent: Money.create(Number(record.totalSpent)),
        kasbonBalance: Money.create(Number(record.kasbonBalance)),
        lastPurchaseAt: record.lastPurchaseAt ?? undefined,
        deletedAt: record.deletedAt,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      },
      record.id,
    );
  };

  async save(customer: Customer): Promise<void> {
    if (customer.companyId !== this.companyId) {
      throw new Error('Tenant mismatch in customer save');
    }

    await this.prisma.customer.upsert({
      where: { id: customer.id },
      update: {
        name: customer.name,
        phone: customer.phone?.value ?? null,
        email: customer.props.email ?? null,
        address: customer.props.address ?? null,
        totalSpent: customer.totalSpent.amount,
        kasbonBalance: customer.kasbonBalance.amount,
        lastPurchaseAt: customer.props.lastPurchaseAt,
        deletedAt: customer.deletedAt,
        updatedAt: customer.props.updatedAt,
      },
      create: {
        id: customer.id,
        companyId: customer.companyId,
        name: customer.name,
        phone: customer.phone?.value ?? null,
        email: customer.props.email ?? null,
        address: customer.props.address ?? null,
        totalSpent: customer.totalSpent.amount,
        kasbonBalance: customer.kasbonBalance.amount,
        deletedAt: customer.deletedAt,
        createdAt: customer.props.createdAt,
        updatedAt: customer.props.updatedAt,
      },
    });
  }

  async findById(id: string): Promise<Customer | null> {
    const record = await this.prisma.customer.findFirst({
      where: { id, companyId: this.companyId, deletedAt: null },
    });
    if (!record) return null;
    return this.mapToDomain(record);
  }

  async findAll(): Promise<Customer[]> {
    const records = await this.prisma.customer.findMany({
      where: { companyId: this.companyId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return records.map((r) => this.mapToDomain(r));
  }

  async delete(id: string): Promise<void> {
    await this.prisma.customer.updateMany({
      where: { id, companyId: this.companyId },
      data: { deletedAt: new Date() },
    });
  }
}
