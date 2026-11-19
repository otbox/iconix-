import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { REFRESH_COOKIE_NAME } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import type {
  AuthenticatedRequest,
  IssuedSession,
  UserProfile,
} from './auth.types.js';
import { AuthResponseDto, UserProfileDto } from './dto/auth-response.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import {
  clearRefreshCookie,
  readRefreshCookie,
  resolveRefreshCookiePath,
  setRefreshCookie,
  type RefreshCookieConfig,
} from './refresh-cookie.js';

@ApiTags('auth')
@Controller()
export class AuthController {
  private readonly cookieConfig: RefreshCookieConfig;

  constructor(
    private readonly authService: AuthService,
    configService: ConfigService,
  ) {
    this.cookieConfig = {
      secure: configService.get<string>('NODE_ENV') === 'production',
      path: resolveRefreshCookiePath(
        configService.get<string>('REFRESH_COOKIE_PATH'),
      ),
    };
  }

  @Post('auth/login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Entra no ERP',
    description: `Devolve o access token e grava o refresh token no cookie httpOnly ${REFRESH_COOKIE_NAME}.`,
  })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'E-mail ou senha incorretos.' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const session = await this.authService.login(dto.email, dto.password);
    return this.respondWithSession(session, response);
  }

  @Post('auth/refresh')
  @HttpCode(200)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({
    summary: 'Renova a sessão pelo cookie',
    description:
      'Troca o refresh token do cookie por um novo e devolve outro access token.',
  })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'Sem sessão ou sessão expirada.' })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    try {
      const session = await this.authService.refresh(
        readRefreshCookie(request),
      );
      return this.respondWithSession(session, response);
    } catch (error) {
      clearRefreshCookie(response, this.cookieConfig);
      throw error;
    }
  }

  @Post('auth/logout')
  @HttpCode(204)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({ summary: 'Sai do ERP, encerrando a sessão do cookie' })
  @ApiNoContentResponse({ description: 'Sessão encerrada.' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.authService.logout(readRefreshCookie(request));
    clearRefreshCookie(response, this.cookieConfig);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Usuário logado, como aparece no topo do ERP' })
  @ApiOkResponse({ type: UserProfileDto })
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
  me(@Req() request: AuthenticatedRequest): UserProfile {
    const { name, role } = request.user!;
    return { name, role };
  }

  private respondWithSession(
    session: IssuedSession,
    response: Response,
  ): AuthResponseDto {
    setRefreshCookie(response, session.refreshToken, this.cookieConfig);
    return { accessToken: session.accessToken, user: session.user };
  }
}
