import {
  AuthenticationStorage,
  InMemoryRefreshTokenStore,
  RefreshTokenError,
  TokenService,
} from '@nestjs/authentication';
import { SESSION_IDLE, SESSION_MAX, SESSION_POLICY } from './session-policy.js';

const MIN = 60 * 1000;

describe('session policy', () => {
  let clock: number;
  let tokens: TokenService;

  beforeEach(() => {
    clock = Date.UTC(2026, 11, 6, 9, 0);
    const storage = new AuthenticationStorage();
    storage.registerSource({ refreshTokens: new InMemoryRefreshTokenStore() });
    tokens = new TokenService(storage, {
      accessToken: { key: 'x'.repeat(32), ttl: '15m' },
      refreshToken: { ttl: SESSION_IDLE, absoluteTtl: SESSION_MAX, now: () => clock },
    });
  });

  const expectExpired = (p: Promise<unknown>) =>
    expect(p).rejects.toSatisfy((e) => e instanceof RefreshTokenError && e.reason === 'expired');

  it('tells the client the same limits the server enforces', () => {
    expect(SESSION_POLICY).toEqual({ idleSeconds: 7200, maxSeconds: 86400 });
  });

  it('keeps an active user signed in: each refresh restarts the idle window', async () => {
    let { refreshToken } = await tokens.issue('user-1');
    for (let i = 0; i < 5; i++) {
      clock += 110 * MIN;
      ({ refreshToken } = await tokens.refresh(refreshToken));
    }
  });

  it('signs out after 2 hours without activity', async () => {
    const { refreshToken } = await tokens.issue('user-1');
    clock += 121 * MIN;
    await expectExpired(tokens.refresh(refreshToken));
  });

  it('signs out after 24 hours however active the user is', async () => {
    let { refreshToken } = await tokens.issue('user-1');
    for (let hour = 1; hour <= 23; hour++) {
      clock += 60 * MIN;
      ({ refreshToken } = await tokens.refresh(refreshToken));
    }
    clock = Date.UTC(2026, 11, 7, 9, 1);
    await expectExpired(tokens.refresh(refreshToken));
  });
});
