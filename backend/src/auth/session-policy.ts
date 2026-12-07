/**
 * How long a sign-in lasts. Each refresh rotates the token and restarts the
 * idle window; the family dies at SESSION_MAX however active the user is.
 */
export const SESSION_IDLE = '2h';
export const SESSION_MAX = '24h';

/** Sent to the client at sign-in so it can end the session on time. */
export const SESSION_POLICY = {
  idleSeconds: 2 * 60 * 60,
  maxSeconds: 24 * 60 * 60,
} as const;
