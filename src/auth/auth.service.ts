import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { MailService } from '../mail/mail.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
} from './dto/auth.dto';
import { JwtPayload } from './jwt.strategy';

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthenticatedUser;
}

export interface ForgotPasswordResponse {
  message: string;
  devResetUrl?: string;
}

const RESET_TOKEN_TTL_MINUTES = 30;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly jwtSecret: string;
  private readonly jwtExpiresIn: string;
  private readonly refreshSecret: string;
  private readonly refreshExpiresIn: string;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly activityLogs: ActivityLogsService,
    private readonly mailService: MailService,
  ) {
    this.jwtSecret = this.configService.get<string>(
      'JWT_SECRET',
      'dev_jwt_secret_fallback_32_chars_min',
    );
    this.jwtExpiresIn = this.configService.get<string>('JWT_EXPIRES_IN', '15m');
    this.refreshSecret = this.configService.get<string>(
      'JWT_REFRESH_SECRET',
      'dev_refresh_secret_fallback_32_chars_min',
    );
    this.refreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');
  }

  async login(dto: LoginDto, ipAddress?: string): Promise<AuthTokensResponse> {
    const user = await this.usersService.findByEmailWithSecrets(dto.email);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Identifiants invalides.');
    }

    const validPassword = await bcrypt.compare(dto.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedException('Identifiants invalides.');
    }

    const tokens = await this.issueTokens(user);
    await this.usersService.markLastLogin(user.id);

    await this.activityLogs.log({
      user: tokens.user,
      action: 'LOGIN',
      entityType: 'AUTH',
      entityId: user.id,
      description: `Connexion réussie de ${user.email}`,
      ipAddress: ipAddress ?? null,
    });

    return tokens;
  }

  async register(dto: RegisterDto, ipAddress?: string): Promise<AuthTokensResponse> {
    const existingCount = await this.usersService.count();
    if (existingCount > 0) {
      throw new ForbiddenException('Un compte administrateur existe déjà. Connectez-vous.');
    }

    const user = await this.usersService.create({
      email: dto.email,
      fullName: dto.fullName,
      password: dto.password,
      role: UserRole.ADMIN,
    });

    const tokens = await this.issueTokens(user);
    await this.usersService.markLastLogin(user.id);

    await this.activityLogs.log({
      user: tokens.user,
      action: 'REGISTER',
      entityType: 'AUTH',
      entityId: user.id,
      description: `Création du compte administrateur initial ${user.email}`,
      ipAddress: ipAddress ?? null,
    });

    return tokens;
  }

  async adminExists(): Promise<{ exists: boolean }> {
    const count = await this.usersService.count();
    return { exists: count > 0 };
  }

  async refresh(refreshToken: string): Promise<AuthTokensResponse> {
    if (!refreshToken) {
      throw new UnauthorizedException('Jeton de rafraîchissement manquant.');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Jeton de rafraîchissement invalide ou expiré.');
    }

    const user = await this.usersService.findByIdWithSecrets(payload.sub);
    if (!user || !user.isActive || !user.refreshTokenHash) {
      throw new UnauthorizedException('Session révoquée ou invalide.');
    }

    const matches = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!matches) {
      await this.usersService.setRefreshTokenHash(user.id, null);
      throw new UnauthorizedException('Jeton de rafraîchissement réutilisé ou compromis.');
    }

    return this.issueTokens(user);
  }

  async logout(refreshToken?: string, ipAddress?: string): Promise<{ loggedOut: boolean }> {
    if (!refreshToken) {
      return { loggedOut: true };
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.refreshSecret,
        ignoreExpiration: true,
      });
      const user = await this.usersService.findByIdWithSecrets(payload.sub);
      if (user) {
        await this.usersService.setRefreshTokenHash(user.id, null);
        await this.activityLogs.log({
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
          },
          action: 'LOGOUT',
          entityType: 'AUTH',
          entityId: user.id,
          description: `Déconnexion de ${user.email}`,
          ipAddress: ipAddress ?? null,
        });
      }
    } catch {
      // Jeton déjà expiré ou invalide : rien à révoquer côté serveur.
    }

    return { loggedOut: true };
  }

  async changePassword(
    actor: AuthenticatedUser,
    dto: ChangePasswordDto,
  ): Promise<{ updated: boolean }> {
    const user = await this.usersService.findByIdWithSecrets(actor.id);
    if (!user) {
      throw new UnauthorizedException('Utilisateur introuvable.');
    }

    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new BadRequestException('Le mot de passe actuel est incorrect.');
    }

    const newHash = await bcrypt.hash(dto.newPassword, 12);
    await this.usersService.updatePassword(user.id, newHash);
    await this.usersService.setRefreshTokenHash(user.id, null);

    await this.activityLogs.log({
      user: actor,
      action: 'PASSWORD_CHANGE',
      entityType: 'AUTH',
      entityId: actor.id,
      description: `Mot de passe modifié par ${actor.email}`,
    });

    return { updated: true };
  }

  async forgotPassword(
    dto: ForgotPasswordDto,
    ipAddress?: string,
    requestOrigin?: string,
  ): Promise<ForgotPasswordResponse> {
    const genericMessage =
      'Si un compte actif correspond à cette adresse email, un lien de réinitialisation vient d’être envoyé.';
    const user = await this.usersService.findByEmailWithSecrets(dto.email.trim());

    if (!user || !user.isActive) {
      return { message: genericMessage };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

    await this.usersService.setPasswordResetToken(user.id, tokenHash, expiresAt);

    const baseUrl = this.resolveBackofficeBaseUrl(requestOrigin);
    const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

    const mailPayload = this.mailService.buildPasswordResetEmail({
      name: user.fullName || user.email,
      email: user.email,
      resetUrl,
      expiresMinutes: RESET_TOKEN_TTL_MINUTES,
    });
    const mailResult = await this.mailService.sendWithRetry(mailPayload);

    await this.activityLogs.log({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      action: 'FORGOT_PASSWORD',
      entityType: 'AUTH',
      entityId: user.id,
      description: `Demande de réinitialisation de mot de passe pour ${user.email}`,
      ipAddress: ipAddress ?? null,
    });

    if (!mailResult.success) {
      this.logger.warn(
        `Envoi du mail de réinitialisation échoué pour ${user.email}: ${mailResult.error ?? 'inconnu'}`,
      );
      const isProduction =
        this.configService.get<string>('NODE_ENV', 'development') === 'production';
      if (!isProduction) {
        this.logger.warn(
          `SMTP inactif (dev) — lien de réinitialisation pour ${user.email} : ${resetUrl}`,
        );
        return { message: genericMessage, devResetUrl: resetUrl };
      }
      throw new BadRequestException(
        "Impossible d'envoyer l'email de réinitialisation pour le moment. Réessayez plus tard.",
      );
    }

    return { message: genericMessage };
  }

  async resetPassword(dto: ResetPasswordDto, ipAddress?: string): Promise<{ reset: boolean }> {
    const tokenHash = this.hashResetToken(dto.token.trim());
    const user = await this.usersService.findByResetTokenHash(tokenHash);

    if (
      !user ||
      !user.isActive ||
      !user.resetPasswordExpiresAt ||
      user.resetPasswordExpiresAt.getTime() < Date.now()
    ) {
      throw new BadRequestException('Lien de réinitialisation invalide ou expiré.');
    }

    const newHash = await bcrypt.hash(dto.newPassword, 12);
    await this.usersService.updatePassword(user.id, newHash);
    await this.usersService.setPasswordResetToken(user.id, null, null);
    await this.usersService.setRefreshTokenHash(user.id, null);

    await this.activityLogs.log({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      action: 'RESET_PASSWORD',
      entityType: 'AUTH',
      entityId: user.id,
      description: `Réinitialisation de mot de passe confirmée pour ${user.email}`,
      ipAddress: ipAddress ?? null,
    });

    return { reset: true };
  }

  private hashResetToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private resolveBackofficeBaseUrl(requestOrigin?: string): string {
    const configured = this.configService
      .get<string>('BACKOFFICE_URL', 'http://localhost:5173')
      .replace(/\/$/, '');

    if (!requestOrigin) {
      return configured;
    }

    try {
      const parsed = new URL(requestOrigin);
      const normalized = `${parsed.protocol}//${parsed.host}`;
      const allowedOrigins = this.configService
        .get<string>('CORS_ORIGINS', 'http://localhost:3000,http://localhost:5173')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => {
          try {
            const u = new URL(item);
            return `${u.protocol}//${u.host}`;
          } catch {
            return item.replace(/\/$/, '');
          }
        });

      const isSandboxPreview = parsed.hostname.endsWith('.e2b.app');
      const isVercelPreview = parsed.hostname.endsWith('.vercel.app');
      if (allowedOrigins.includes(normalized) || isSandboxPreview || isVercelPreview) {
        return normalized;
      }
    } catch {
      return configured;
    }

    return configured;
  }

  private async issueTokens(user: User): Promise<AuthTokensResponse> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.jwtSecret,
        expiresIn: this.jwtExpiresIn as `${number}m`,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.refreshSecret,
        expiresIn: this.refreshExpiresIn as `${number}d`,
      }),
    ]);

    const refreshHash = await bcrypt.hash(refreshToken, 10);
    await this.usersService.setRefreshTokenHash(user.id, refreshHash);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    };
  }
}
