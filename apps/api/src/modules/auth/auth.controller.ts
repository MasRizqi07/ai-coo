import { Controller, Post, Get, Body, UsePipes, Req } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto } from '@ai-coo/shared-types';
import { registerSchema, loginSchema } from '@ai-coo/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { Public } from '../../common/decorators/public.decorator';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../../common/types/authenticated-request.interface';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @RateLimit({ limit: 5, ttlSeconds: 60, keyPrefix: 'auth:register' })
  @ApiOperation({ summary: 'Register a new company owner' })
  @UsePipes(new ZodValidationPipe(registerSchema))
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @RateLimit({ limit: 10, ttlSeconds: 60, keyPrefix: 'auth:login' })
  @ApiOperation({ summary: 'Login user and get JWT token' })
  @UsePipes(new ZodValidationPipe(loginSchema))
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile and company info' })
  async getMe(@Req() req: AuthenticatedRequest) {
    return this.authService.getMe(req.user.sub, req.user.companyId);
  }
}
