import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { UserRole } from '../common/enums/domain.enums';
import { MailService } from '../mail/mail.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<Partial<UsersService>>;
  let jwtService: jest.Mocked<Partial<JwtService>>;
  let activityLogs: jest.Mocked<Partial<ActivityLogsService>>;
  let mailService: jest.Mocked<Partial<MailService>>;

  beforeEach(() => {
    usersService = {
      findByEmailWithSecrets: jest.fn(),
      findByResetTokenHash: jest.fn(),
      setRefreshTokenHash: jest.fn().mockResolvedValue(undefined),
      setPasswordResetToken: jest.fn().mockResolvedValue(undefined),
      updatePassword: jest.fn().mockResolvedValue(undefined),
      markLastLogin: jest.fn().mockResolvedValue(undefined),
    };
    jwtService = {
      signAsync: jest
        .fn()
        .mockResolvedValueOnce('access-token-123')
        .mockResolvedValueOnce('refresh-token-456'),
      verifyAsync: jest.fn(),
    };
    activityLogs = {
      log: jest.fn().mockResolvedValue(undefined),
    };
    mailService = {
      buildPasswordResetEmail: jest.fn().mockReturnValue({
        to: 'admin@rindraleon.dev',
        subject: 'Reset',
        text: 'Reset link',
        html: '<p>Reset link</p>',
      }),
      sendWithRetry: jest.fn().mockResolvedValue({ success: true, attempts: 1 }),
    };
    const configService = {
      get: jest.fn((_k: string, def: string) => def),
    } as unknown as ConfigService;

    service = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      configService,
      activityLogs as unknown as ActivityLogsService,
      mailService as unknown as MailService,
    );
  });

  it('authentifie un utilisateur actif avec mot de passe valide', async () => {
    const passwordHash = await bcrypt.hash('StrongPass!2026', 4);
    const mockUser = {
      id: 'user-uuid-1',
      email: 'admin@rindraleon.dev',
      fullName: 'Rindra Léon',
      role: UserRole.ADMIN,
      isActive: true,
      passwordHash,
    } as User;

    (usersService.findByEmailWithSecrets as jest.Mock).mockResolvedValue(mockUser);

    const result = await service.login({
      email: 'admin@rindraleon.dev',
      password: 'StrongPass!2026',
    });

    expect(result.accessToken).toBe('access-token-123');
    expect(result.refreshToken).toBe('refresh-token-456');
    expect(result.user.email).toBe('admin@rindraleon.dev');
    expect(usersService.setRefreshTokenHash).toHaveBeenCalled();
    expect(activityLogs.log).toHaveBeenCalledWith(expect.objectContaining({ action: 'LOGIN' }));
  });

  it('rejette un mot de passe invalide', async () => {
    const passwordHash = await bcrypt.hash('StrongPass!2026', 4);
    (usersService.findByEmailWithSecrets as jest.Mock).mockResolvedValue({
      id: 'user-uuid-1',
      email: 'admin@rindraleon.dev',
      isActive: true,
      passwordHash,
    });

    await expect(
      service.login({ email: 'admin@rindraleon.dev', password: 'WrongPassword' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('génère un jeton de réinitialisation et envoie un email sans divulguer les comptes inconnus', async () => {
    const mockUser = {
      id: 'user-uuid-1',
      email: 'admin@rindraleon.dev',
      fullName: 'Rindra Léon',
      role: UserRole.ADMIN,
      isActive: true,
    } as User;

    (usersService.findByEmailWithSecrets as jest.Mock).mockResolvedValueOnce(mockUser);
    const knownResult = await service.forgotPassword(
      { email: 'admin@rindraleon.dev' },
      '127.0.0.1',
    );
    expect(knownResult.message).toContain('lien de réinitialisation');
    expect(usersService.setPasswordResetToken).toHaveBeenCalledWith(
      'user-uuid-1',
      expect.any(String),
      expect.any(Date),
    );
    expect(mailService.sendWithRetry).toHaveBeenCalledTimes(1);

    (usersService.findByEmailWithSecrets as jest.Mock).mockResolvedValueOnce(null);
    const unknownResult = await service.forgotPassword({ email: 'unknown@example.com' });
    expect(unknownResult.message).toBe(knownResult.message);
    expect(mailService.sendWithRetry).toHaveBeenCalledTimes(1);
  });

  it('réinitialise le mot de passe avec un jeton valide et rejette un jeton expiré', async () => {
    const futureUser = {
      id: 'user-uuid-1',
      email: 'admin@rindraleon.dev',
      fullName: 'Rindra Léon',
      role: UserRole.ADMIN,
      isActive: true,
      resetPasswordExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    } as User;

    (usersService.findByResetTokenHash as jest.Mock).mockResolvedValueOnce(futureUser);
    const res = await service.resetPassword({
      token: 'a'.repeat(64),
      newPassword: 'NewStrongPass!2026',
    });
    expect(res).toEqual({ reset: true });
    expect(usersService.updatePassword).toHaveBeenCalledWith('user-uuid-1', expect.any(String));
    expect(usersService.setPasswordResetToken).toHaveBeenCalledWith('user-uuid-1', null, null);
    expect(usersService.setRefreshTokenHash).toHaveBeenCalledWith('user-uuid-1', null);

    (usersService.findByResetTokenHash as jest.Mock).mockResolvedValueOnce({
      ...futureUser,
      resetPasswordExpiresAt: new Date(Date.now() - 1000),
    });
    await expect(
      service.resetPassword({ token: 'b'.repeat(64), newPassword: 'NewStrongPass!2026' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
