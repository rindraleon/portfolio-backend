import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { ChangePasswordDto, LoginDto } from './dto/auth.dto';
import { JwtPayload } from './jwt.strategy';

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthenticatedUser;
}

@Injectable()
export class AuthService {
  private readonly jwtSecret: string;
  private readonly jwtExpiresIn: string;
  private readonly refreshSecret: string;
  private readonly refreshExpiresIn: string;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly activityLogs: ActivityLogsService,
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

  async logout(actor: AuthenticatedUser, ipAddress?: string): Promise<{ loggedOut: boolean }> {
    await this.usersService.setRefreshTokenHash(actor.id, null);
    await this.activityLogs.log({
      user: actor,
      action: 'LOGOUT',
      entityType: 'AUTH',
      entityId: actor.id,
      description: `Déconnexion de ${actor.email}`,
      ipAddress: ipAddress ?? null,
    });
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
