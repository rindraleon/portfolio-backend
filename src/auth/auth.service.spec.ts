import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { UserRole } from '../common/enums/domain.enums';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<Partial<UsersService>>;
  let jwtService: jest.Mocked<Partial<JwtService>>;
  let activityLogs: jest.Mocked<Partial<ActivityLogsService>>;

  beforeEach(() => {
    usersService = {
      findByEmailWithSecrets: jest.fn(),
      setRefreshTokenHash: jest.fn().mockResolvedValue(undefined),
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
    const configService = {
      get: jest.fn((_k: string, def: string) => def),
    } as unknown as ConfigService;

    service = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      configService,
      activityLogs as unknown as ActivityLogsService,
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
});
