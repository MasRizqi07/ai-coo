import { ForbiddenException, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@ai-coo/shared-types';
import { RolesGuard } from './roles.guard';

function createMockContext(userRole?: string): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        user: userRole ? { sub: 'u1', companyId: 'c1', role: userRole } : undefined,
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('allows OWNER on OWNER-only route', () => {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => (key === 'roles' ? [Role.OWNER] : false)),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(createMockContext(Role.OWNER))).toBe(true);
  });

  it('blocks STAFF on OWNER-only route with ForbiddenException', () => {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => (key === 'roles' ? [Role.OWNER] : false)),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(createMockContext(Role.STAFF))).toThrow(ForbiddenException);
  });

  it('allows any authenticated user when no @Roles metadata is set', () => {
    const reflector = {
      getAllAndOverride: jest.fn(() => undefined),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(createMockContext(Role.STAFF))).toBe(true);
  });
});
