import { randomUUID } from 'node:crypto';
import { digest, equalSecret, hashPassword, newSecret, unknownPasswordHash, verifyPassword } from './crypto.ts';
import { first, type Database, type Query } from './database.ts';
import { ApiError } from './errors.ts';

interface Credentials {
  id: string;
  password_hash: string;
  recovery_hash: string;
}

export const sessionLifetimeMs = 30 * 86_400_000;

export function accounts(db: Database) {
  const lookup = (loginId: string) => first<Credentials>(db,
    'SELECT id, password_hash, recovery_hash FROM accounts WHERE login_id = $1', [loginId],
  );

  return {
    async register(password: string, now: Date) {
      const accountId = randomUUID();
      const loginId = randomUUID();
      const recoveryCode = newSecret();
      const encoded = await hashPassword(password);
      await db.transaction(async (tx) => {
        await tx.rows(`
          INSERT INTO accounts (id, login_id, password_hash, recovery_hash, created_at) VALUES ($1, $2, $3, $4, $5)
        `, [accountId, loginId, encoded, digest(recoveryCode), now.toISOString()]);
        await tx.rows("INSERT INTO account_plans (account_id, plan) VALUES ($1, 'free')", [accountId]);
      });

      return { accountId, loginId, recoveryCode };
    },

    async login(loginId: string, password: string, now: Date) {
      const account = await lookup(loginId);
      const valid = await verifyPassword(password, account?.password_hash ?? unknownPasswordHash);
      if (!valid || !account) throw new ApiError(401, 'invalid_credentials');

      const token = newSecret();
      const tokenHash = digest(token);
      const expiresAt = new Date(now.getTime() + sessionLifetimeMs).toISOString();
      await db.transaction(async (tx) => {
        const inserted = await first<{ token_hash: string }>(tx, `
          INSERT INTO sessions (token_hash, account_id, expires_at)
          SELECT $1, id, $2 FROM accounts WHERE id = $3 AND password_hash = $4
          RETURNING token_hash
        `, [tokenHash, expiresAt, account.id, account.password_hash]);
        if (!inserted) throw new ApiError(401, 'invalid_credentials');
        await tx.rows(`
          DELETE FROM sessions WHERE token_hash IN (
            SELECT token_hash FROM sessions WHERE account_id = $1 AND token_hash <> $2
            ORDER BY expires_at DESC, token_hash DESC LIMIT 2147483647 OFFSET 9
          )
        `, [account.id, tokenHash]);
      });
      return { token, expiresAt, accountId: account.id };
    },

    async recover(loginId: string, recoveryCode: string, password: string) {
      const account = await lookup(loginId);
      const valid = equalSecret(digest(recoveryCode), account?.recovery_hash ?? '0'.repeat(64));
      const encoded = await hashPassword(password);
      if (!valid || !account) throw new ApiError(401, 'invalid_credentials');

      const replacement = newSecret();
      await db.transaction(async (tx) => {
        const changed = await first<{ id: string }>(tx, `
          UPDATE accounts SET password_hash = $1, recovery_hash = $2
          WHERE id = $3 AND recovery_hash = $4 RETURNING id
        `, [encoded, digest(replacement), account.id, account.recovery_hash]);
        if (!changed) throw new ApiError(401, 'invalid_credentials');
        await tx.rows('DELETE FROM sessions WHERE account_id = $1', [account.id]);
      });
      return { recoveryCode: replacement };
    },
  };
}

export async function authenticate(tx: Query, token: string, now: Date) {
  const session = await first<{ account_id: string }>(tx,
    'SELECT account_id FROM sessions WHERE token_hash = $1 AND expires_at > $2',
    [digest(token), now.toISOString()],
  );
  if (!session) throw new ApiError(401, 'unauthorized');
  return session.account_id;
}

export function revokeSession(db: Query, token: string) {
  return db.rows('DELETE FROM sessions WHERE token_hash = $1', [digest(token)]);
}
