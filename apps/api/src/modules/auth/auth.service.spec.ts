import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Role } from '@ai-coo/database';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let prisma: PrismaService;
  let jwtService: JwtService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: {
            user: {
              findUnique: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
            },
            company: {
              create: jest.fn(),
            },
            $transaction: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prisma = module.get<PrismaService>(PrismaService);
    jwtService = module.get<JwtService>(JwtService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('should return a token if credentials are valid', async () => {
      const user = {
        id: '1',
        name: 'Test User',
        email: 'test@test.com',
        passwordHash: 'hash',
        role: Role.OWNER,
        companyId: 'c1',
        isActive: true,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      jest.spyOn(jwtService, 'signAsync').mockResolvedValue('token');

      const result = await service.login({ email: 'TEST@TEST.COM', password: 'password' });

      expect(result.accessToken).toBe('token');
      expect(result.access_token).toBe('token');
      expect(result.user.email).toBe('test@test.com');
      expect(bcrypt.compare).toHaveBeenCalledWith('password', 'hash');
    });

    it('should reject inactive staff accounts', async () => {
      const user = {
        id: '2',
        name: 'Inactive Staff',
        email: 'staff@test.com',
        passwordHash: 'hash',
        role: Role.STAFF,
        companyId: 'c1',
        isActive: false,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(user);

      await expect(
        service.login({ email: 'staff@test.com', password: 'password' }),
      ).rejects.toThrow('dinonaktifkan');
    });

    it('should throw UnauthorizedException if user not found', async () => {
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);

      await expect(service.login({ email: 'test@test.com', password: 'password' })).rejects.toThrow(
        'Email atau kata sandi tidak cocok.',
      );
    });
  });
});
