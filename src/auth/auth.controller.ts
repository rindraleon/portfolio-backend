import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { ApiMessage, CurrentUser, Public } from '../common/decorators/common.decorators';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { AuthService } from './auth.service';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
} from './dto/auth.dto';

const REFRESH_COOKIE_NAME = 'refresh_token';

@ApiTags('Auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  private readonly cookieSecure: boolean;

  constructor(
    private readonly authService: AuthService,
    configService: ConfigService,
  ) {
    this.cookieSecure = configService.get<string>('COOKIE_SECURE', 'false') === 'true';
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiMessage('Connexion réussie')
  @ApiOperation({ summary: 'Authentifier un utilisateur et émettre JWT + Refresh Token' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, req.ip);
    this.setRefreshCookie(res, result.refreshToken);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Get('admin-exists')
  @ApiMessage('Statut administrateur')
  @ApiOperation({ summary: 'Vérifier si un compte administrateur existe déjà' })
  adminExists() {
    return this.authService.adminExists();
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiMessage('Compte administrateur créé')
  @ApiOperation({
    summary: 'Créer le premier compte administrateur (uniquement si aucun utilisateur)',
  })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto, req.ip);
    this.setRefreshCookie(res, result.refreshToken);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiMessage('Demande traitée')
  @ApiOperation({ summary: 'Demander un lien de réinitialisation de mot de passe par email' })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    let originHeader: string | undefined;
    if (typeof req.headers.origin === 'string') {
      originHeader = req.headers.origin;
    } else if (typeof req.headers.referer === 'string') {
      originHeader = req.headers.referer;
    }
    return this.authService.forgotPassword(dto, req.ip, originHeader);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiMessage('Mot de passe réinitialisé avec succès')
  @ApiOperation({ summary: 'Réinitialiser le mot de passe à l’aide d’un jeton valide' })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return this.authService.resetPassword(dto, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiMessage('Session rafraîchie avec succès')
  @ApiOperation({ summary: 'Rafraîchir le jeton d’accès via Refresh Token' })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
    const token = cookies[REFRESH_COOKIE_NAME] || dto.refreshToken || '';
    const result = await this.authService.refresh(token);
    this.setRefreshCookie(res, result.refreshToken);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiMessage('Déconnexion effectuée')
  @ApiOperation({ summary: 'Révoquer le refresh token et fermer la session' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
    const token = cookies[REFRESH_COOKIE_NAME] ?? '';
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: this.cookieSecure ? 'none' : 'lax',
      secure: this.cookieSecure,
      path: '/',
    });
    return this.authService.logout(token, req.ip);
  }

  @Get('me')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @ApiOperation({ summary: 'Récupérer les informations de l’utilisateur connecté' })
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Patch('change-password')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @ApiMessage('Mot de passe mis à jour avec succès')
  @ApiOperation({ summary: 'Modifier le mot de passe de l’utilisateur courant' })
  changePassword(@CurrentUser() user: AuthenticatedUser, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user, dto);
  }

  private setRefreshCookie(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: this.cookieSecure ? 'none' : 'lax',
      secure: this.cookieSecure,
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
}
