import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  CreateTeamMemberDto,
  ResetTeamPasswordDto,
  Role,
  TeamMember,
  UpdateTeamMemberDto,
} from '@ai-coo/shared-types';

@Injectable()
export class TeamService {
  constructor(private readonly prisma: PrismaService) {}

  async listMembers(companyId: string): Promise<TeamMember[]> {
    return this.prisma.withTenantTransaction(companyId, async (tx) => {
      const users = await tx.user.findMany({
        where: { companyId },
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
      });

      return users.map((u) => ({
        ...u,
        role: u.role as unknown as Role,
      }));
    });
  }

  async createMember(
    companyId: string,
    actorUserId: string,
    dto: CreateTeamMemberDto,
  ): Promise<TeamMember> {
    const normalizedEmail = dto.email.trim().toLowerCase();

    const existing = await this.prisma.withAuthTransaction('lookup', (tx) =>
      tx.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } }),
    );
    if (existing) {
      throw new ConflictException('Email sudah digunakan oleh akun lain.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.withTenantTransaction(companyId, async (tx) => {
      const created = await tx.user.create({
        data: {
          companyId,
          name: dto.name.trim(),
          email: normalizedEmail,
          passwordHash,
          role: dto.role || Role.STAFF,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          companyId,
          actorUserId,
          action: 'STAFF_CREATED',
          entityType: 'User',
          entityId: created.id,
          metadata: { email: created.email, role: created.role },
        },
      });

      return {
        ...created,
        role: created.role as unknown as Role,
      };
    });
  }

  async updateMember(
    companyId: string,
    actorUserId: string,
    memberId: string,
    dto: UpdateTeamMemberDto,
  ): Promise<TeamMember> {
    if (memberId === actorUserId && dto.isActive === false) {
      throw new BadRequestException('Anda tidak dapat menonaktifkan akun Anda sendiri.');
    }
    if (memberId === actorUserId && dto.role && dto.role !== Role.OWNER) {
      throw new BadRequestException('Pemilik tidak dapat menurunkan perannya sendiri.');
    }

    return this.prisma.withTenantTransaction(companyId, async (tx) => {
      const existing = await tx.user.findFirst({
        where: { id: memberId, companyId },
      });
      if (!existing) {
        throw new NotFoundException('Anggota tim tidak ditemukan.');
      }

      const updated = await tx.user.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.role !== undefined ? { role: dto.role } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          companyId,
          actorUserId,
          action: 'STAFF_UPDATED',
          entityType: 'User',
          entityId: updated.id,
          metadata: { role: updated.role, isActive: updated.isActive },
        },
      });

      return {
        ...updated,
        role: updated.role as unknown as Role,
      };
    });
  }

  async resetPassword(
    companyId: string,
    actorUserId: string,
    memberId: string,
    dto: ResetTeamPasswordDto,
  ): Promise<{ success: boolean }> {
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);

    return this.prisma.withTenantTransaction(companyId, async (tx) => {
      const existing = await tx.user.findFirst({
        where: { id: memberId, companyId },
        select: { id: true },
      });
      if (!existing) {
        throw new NotFoundException('Anggota tim tidak ditemukan.');
      }

      await tx.user.update({
        where: { id: existing.id },
        data: { passwordHash },
      });

      await tx.auditLog.create({
        data: {
          companyId,
          actorUserId,
          action: 'STAFF_PASSWORD_RESET',
          entityType: 'User',
          entityId: existing.id,
        },
      });

      return { success: true };
    });
  }
}
