import { BadRequestException, ConflictException } from '@nestjs/common';
import { Role } from '@ai-coo/shared-types';
import { TeamService } from './team.service';
import { PrismaService } from '../../common/prisma/prisma.service';

describe('TeamService', () => {
  const createMockPrisma = () => {
    const tx = {
      user: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      auditLog: {
        create: jest.fn(),
      },
    };

    const prisma = {
      ...tx,
      withTenantTransaction: jest.fn((_companyId: string, fn: (t: typeof tx) => unknown) => fn(tx)),
      withAuthTransaction: jest.fn((_mode: string, fn: (t: typeof tx) => unknown) => fn(tx)),
    };

    return { prisma: prisma as unknown as PrismaService, tx };
  };

  it('rejects duplicate email when adding a team member', async () => {
    const { prisma, tx } = createMockPrisma();
    const service = new TeamService(prisma);

    tx.user.findUnique.mockResolvedValue({ id: 'existing-user' });

    await expect(
      service.createMember('comp-1', 'owner-1', {
        name: 'Kasir Baru',
        email: 'KASIR@toko.id',
        password: 'password123',
        role: Role.STAFF,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks an owner from deactivating their own account', async () => {
    const { prisma, tx } = createMockPrisma();
    const service = new TeamService(prisma);

    tx.user.findFirst.mockResolvedValue({
      id: 'owner-1',
      companyId: 'comp-1',
      role: 'OWNER',
      isActive: true,
    });

    await expect(
      service.updateMember('comp-1', 'owner-1', 'owner-1', { isActive: false }),
    ).rejects.toThrow(BadRequestException);
  });
});
