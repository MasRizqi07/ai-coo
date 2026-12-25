import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma } from '@ai-coo/database';
import { AuthResponse, LoginDto, RegisterDto, Role } from '@ai-coo/shared-types';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    const existingUser = await this.runAuthLookup((tx) =>
      tx.user.findUnique({ where: { email: normalizedEmail } }),
    );
    if (existingUser) {
      throw new BadRequestException('Email sudah terdaftar. Gunakan email lain atau masuk.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const result = await this.runAuthRegister(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: dto.companyName.trim(),
          businessType: dto.businessType,
        },
      });

      const user = await tx.user.create({
        data: {
          companyId: company.id,
          name: dto.userName.trim(),
          email: normalizedEmail,
          passwordHash,
          role: 'OWNER',
          isActive: true,
        },
      });

      return { company, user };
    });

    const payload = { sub: result.user.id, companyId: result.company.id, role: result.user.role };
    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      access_token: accessToken,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role as unknown as Role,
        companyId: result.company.id,
      },
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    const user = await this.runAuthLookup((tx) =>
      tx.user.findUnique({ where: { email: normalizedEmail } }),
    );

    if (!user) {
      throw new UnauthorizedException('Email atau kata sandi tidak cocok.');
    }

    if (user.isActive === false) {
      throw new UnauthorizedException('Akun Anda dinonaktifkan. Hubungi Pemilik Toko.');
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Email atau kata sandi tidak cocok.');
    }

    // Best-effort lastLoginAt update inside tenant transaction
    if (typeof this.prisma.withTenantTransaction === 'function') {
      await this.prisma
        .withTenantTransaction(user.companyId, async (tx) => {
          await tx.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
          });
        })
        .catch(() => undefined);
    }

    const payload = { sub: user.id, companyId: user.companyId, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      access_token: accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as unknown as Role,
        companyId: user.companyId,
      },
    };
  }

  async getMe(userId: string, companyId?: string) {
    const fetchUser = (tx: Prisma.TransactionClient) =>
      tx.user.findUnique({
        where: { id: userId },
        include: {
          company: {
            select: {
              id: true,
              name: true,
              businessType: true,
              phone: true,
              address: true,
              receiptFooter: true,
              taxRatePct: true,
              defaultLowStockLevel: true,
              defaultKasbonLimit: true,
              onboardingCompletedAt: true,
            },
          },
        },
      });

    const user =
      companyId && typeof this.prisma.withTenantTransaction === 'function'
        ? await this.prisma.withTenantTransaction(companyId, fetchUser)
        : await this.runAuthLookup(fetchUser);

    if (!user || user.isActive === false) {
      throw new UnauthorizedException('Sesi pengguna tidak ditemukan atau tidak aktif.');
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
      company: {
        ...user.company,
        taxRatePct: Number(user.company.taxRatePct ?? 0),
        defaultKasbonLimit:
          user.company.defaultKasbonLimit !== null && user.company.defaultKasbonLimit !== undefined
            ? Number(user.company.defaultKasbonLimit)
            : null,
      },
    };
  }

  private async runAuthLookup<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    if (typeof this.prisma.withAuthTransaction === 'function') {
      return this.prisma.withAuthTransaction('lookup', fn);
    }
    return fn(this.prisma);
  }

  private async runAuthRegister<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    if (typeof this.prisma.withAuthTransaction === 'function') {
      return this.prisma.withAuthTransaction('register', fn);
    }
    return this.prisma.$transaction(fn);
  }
}
