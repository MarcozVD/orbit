import type { Database } from './database.ts';

export async function prune(db: Database, now: Date) {
  const cutoff = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  const before = cutoff(35).slice(0, 10);
  await db.transaction(async (tx) => {
    await tx.rows('DELETE FROM sessions WHERE expires_at <= $1', [now.toISOString()]);
    await tx.rows('DELETE FROM invitations WHERE expires_at <= $1', [now.toISOString()]);
    await tx.rows('DELETE FROM rate_limits WHERE window_end <= $1', [cutoff(1)]);
    await tx.rows('DELETE FROM usage_receipts WHERE day < $1', [before]);
    await tx.rows('DELETE FROM account_usage WHERE day < $1', [before]);
    await tx.rows('DELETE FROM team_usage WHERE day < $1', [before]);
    await tx.rows('DELETE FROM stripe_events WHERE received_at < $1', [cutoff(35)]);
  });
}
