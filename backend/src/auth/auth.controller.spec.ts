import { UnauthorizedException } from '@nestjs/common';
import {
  AuthenticationStorage,
  InMemoryRefreshTokenStore,
  TokenService,
} from '@nestjs/authentication';
import { AuthController } from './auth.controller.js';
import type { CredentialsService } from './credentials.service.js';

describe('AuthController', () => {
  const active = new Set<string>();
  let tokens: TokenService;
  let controller: AuthController;

  beforeEach(() => {
    active.clear();
    const storage = new AuthenticationStorage();
    storage.registerSource({ refreshTokens: new InMemoryRefreshTokenStore() });
    tokens = new TokenService(storage, { accessToken: { key: 'x'.repeat(32), ttl: '15m' } });
    const credentials = { isActive: (id: string) => Promise.resolve(active.has(id)) };
    controller = new AuthController(credentials as unknown as CredentialsService, tokens);
  });

  it('renews the session of an active account', async () => {
    active.add('u1');
    const { refreshToken } = await tokens.issue('u1');
    const next = await controller.refresh(refreshToken);
    expect(next.accessToken).toBeTruthy();
    expect(next.refreshToken).not.toBe(refreshToken);
  });

  it('refuses to renew a disabled account, without spending the token', async () => {
    const { refreshToken } = await tokens.issue('u1');
    await expect(controller.refresh(refreshToken)).rejects.toBeInstanceOf(UnauthorizedException);
    // Re-enabled: the same token still works (it wasn't burned as a reuse).
    active.add('u1');
    await expect(controller.refresh(refreshToken)).resolves.toBeTruthy();
  });

  it('lets a client log out without an access token, and the session is revoked', async () => {
    // The marker @Public() sets (a global symbol in @nestjs/authentication).
    const PUBLIC = Symbol.for('@nestjs/authentication:public');
    expect(Reflect.getMetadata(PUBLIC, AuthController.prototype.logout)).toBe(true);

    active.add('u1');
    const { refreshToken } = await tokens.issue('u1');
    await controller.logout(refreshToken);
    await expect(controller.refresh(refreshToken)).rejects.toThrow();
  });
});
