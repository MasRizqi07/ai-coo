import { Injectable } from '@nestjs/common';
import { Customer as PrismaCustomer, Prisma } from '@ai-coo/database';
import { UpdateCustomerDto } from '@ai-coo/shared-types';
import { PrismaService } from '../../../../common/prisma/prisma.service';
import {
  CustomerQueryOptions,
  ICustomerRepository,
  PaginatedCustomersResult,
} from '../../domain/repositories/customer.repository.interface';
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

  private async runTx<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    if (typeof this.prisma.withTenantTransaction === 'function') {
      return this.prisma.withTenantTransaction(this.companyId, fn);
    }
    return fn(this.prisma);
  }

  private mapToDomain = (record: PrismaCustomer): Customer => {
    return Customer.create(
      {
        companyId: record.companyId,
        name: record.name,
        phone: record.phone ? IndonesianPhone.create(record.phone) : undefined,
        email: record.email ?? undefined,
        address: record.address ?? undefined,
        totalSpent: Money.create(Math.max(0, Number(record.totalSpent))),
        kasbonBalance: Money.create(Math.max(0, Number(record.kasbonBalance))),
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

    await this.runTx(async (tx) => {
      const existing = await tx.customer.findFirst({
        where: { id: customer.id, companyId: this.companyId },
        select: { id: true },
      });

      if (existing) {
        await tx.customer.updateMany({
          where: { id: customer.id, companyId: this.companyId },
          data: {
            name: customer.name,
            phone: customer.phone?.value ?? null,
            email: customer.props.email ?? null,
            address: customer.props.address ?? null,
            deletedAt: customer.deletedAt,
            updatedAt: new Date(),
          },
        });
      } else {
        await tx.customer.create({
          data: {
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
    });
  }

  async updateDetailsAtomic(id: string, dto: UpdateCustomerDto): Promise<Customer | null> {
    return this.runTx(async (tx) => {
      const existing = await tx.customer.findFirst({
        where: { id, companyId: this.companyId, deletedAt: null },
      });
      if (!existing) return null;

      let nextPhone: string | null | undefined;
      if (dto.phone === '') {
        nextPhone = null;
      } else if (dto.phone !== undefined) {
        nextPhone = IndonesianPhone.create(dto.phone).value;
      }

      // Never overwrite totalSpent or kasbonBalance during profile edits
      const updated = await tx.customer.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim() || null } : {}),
          ...(dto.address !== undefined ? { address: dto.address.trim() || null } : {}),
        },
      });

      return this.mapToDomain(updated);
    });
  }

  async findById(id: string): Promise<Customer | null> {
    return this.runTx(async (tx) => {
      const record = await tx.customer.findFirst({
        where: { id, companyId: this.companyId, deletedAt: null },
      });
      if (!record) return null;
      return this.mapToDomain(record);
    });
  }

  async findAll(): Promise<Customer[]> {
    return this.runTx(async (tx) => {
      const records = await tx.customer.findMany({
        where: { companyId: this.companyId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
      return records.map((r) => this.mapToDomain(r));
    });
  }

  async findPaginated(options: CustomerQueryOptions): Promise<PaginatedCustomersResult> {
    const take = Math.max(1, Math.min(options.limit || 200, 500));
    const where: Prisma.CustomerWhereInput = {
      companyId: this.companyId,
      deletedAt: null,
      ...(options.hasKasbon ? { kasbonBalance: { gt: 0 } } : {}),
      ...(options.search
        ? {
            OR: [
              { name: { contains: options.search, mode: 'insensitive' } },
              { phone: { contains: options.search, mode: 'insensitive' } },
              { email: { contains: options.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.runTx(async (tx) => {
      const [records, total] = await Promise.all([
        tx.customer.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: take + 1,
          ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
        }),
        tx.customer.count({ where }),
      ]);

      const hasMore = records.length > take;
      const sliced = hasMore ? records.slice(0, take) : records;
      const nextCursor = hasMore ? (sliced[sliced.length - 1]?.id ?? null) : null;

      return {
        items: sliced.map((r) => this.mapToDomain(r)),
        nextCursor,
        total,
      };
    });
  }

  async delete(id: string): Promise<void> {
    await this.runTx(async (tx) => {
      await tx.customer.updateMany({
        where: { id, companyId: this.companyId },
        data: { deletedAt: new Date() },
      });
    });
  }
}
