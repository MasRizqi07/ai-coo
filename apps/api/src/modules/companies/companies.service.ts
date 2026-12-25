import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@ai-coo/database';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CompanyProfileResponse, UpdateCompanyDto } from '@ai-coo/shared-types';

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  private async runTx<T>(
    companyId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    if (typeof this.prisma.withTenantTransaction === 'function') {
      return this.prisma.withTenantTransaction(companyId, fn);
    }
    return fn(this.prisma);
  }

  async getProfile(companyId: string): Promise<CompanyProfileResponse> {
    return this.runTx(companyId, async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId },
        include: {
          _count: {
            select: {
              products: { where: { deletedAt: null } },
              customers: { where: { deletedAt: null } },
              sales: { where: { status: 'COMPLETED' } },
              users: { where: { isActive: true } },
            },
          },
        },
      });

      if (!company) {
        throw new NotFoundException('Profil usaha tidak ditemukan.');
      }

      return {
        id: company.id,
        name: company.name,
        businessType: company.businessType as unknown as CompanyProfileResponse['businessType'],
        phone: company.phone,
        address: company.address,
        receiptFooter: company.receiptFooter,
        taxRatePct: Number(company.taxRatePct ?? 0),
        defaultLowStockLevel: company.defaultLowStockLevel ?? 10,
        defaultKasbonLimit:
          company.defaultKasbonLimit !== null ? Number(company.defaultKasbonLimit) : null,
        onboardingCompletedAt: company.onboardingCompletedAt,
        _count: company._count,
      };
    });
  }

  async updateProfile(companyId: string, dto: UpdateCompanyDto): Promise<CompanyProfileResponse> {
    return this.runTx(companyId, async (tx) => {
      const updated = await tx.company.update({
        where: { id: companyId },
        data: {
          ...(dto.name ? { name: dto.name.trim() } : {}),
          ...(dto.businessType ? { businessType: dto.businessType } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
          ...(dto.address !== undefined ? { address: dto.address.trim() || null } : {}),
          ...(dto.receiptFooter !== undefined
            ? { receiptFooter: dto.receiptFooter.trim() || null }
            : {}),
          ...(dto.taxRatePct !== undefined ? { taxRatePct: dto.taxRatePct } : {}),
          ...(dto.defaultLowStockLevel !== undefined
            ? { defaultLowStockLevel: dto.defaultLowStockLevel }
            : {}),
          ...(dto.defaultKasbonLimit !== undefined
            ? { defaultKasbonLimit: dto.defaultKasbonLimit }
            : {}),
        },
      });

      return {
        id: updated.id,
        name: updated.name,
        businessType: updated.businessType as unknown as CompanyProfileResponse['businessType'],
        phone: updated.phone,
        address: updated.address,
        receiptFooter: updated.receiptFooter,
        taxRatePct: Number(updated.taxRatePct ?? 0),
        defaultLowStockLevel: updated.defaultLowStockLevel ?? 10,
        defaultKasbonLimit:
          updated.defaultKasbonLimit !== null ? Number(updated.defaultKasbonLimit) : null,
        onboardingCompletedAt: updated.onboardingCompletedAt,
      };
    });
  }

  async completeOnboarding(companyId: string): Promise<{ onboardingCompletedAt: string }> {
    return this.runTx(companyId, async (tx) => {
      const now = new Date();
      const updated = await tx.company.update({
        where: { id: companyId },
        data: { onboardingCompletedAt: now },
        select: { onboardingCompletedAt: true },
      });

      return {
        onboardingCompletedAt: (updated.onboardingCompletedAt || now).toISOString(),
      };
    });
  }
}
