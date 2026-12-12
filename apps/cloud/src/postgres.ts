import { randomInt } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import type { Database, Parameter, Query } from './database.ts';
import { ApiError } from './errors.ts';

function sql(client: Pool | PoolClient): Query {
  return {
    async rows<Row>(statement: string, params: readonly Parameter[] = []) {
      const result = await client.query<Row & QueryResultRow>(statement, [...params]);
      return result.rows;
    },
  };
}

export function postgres(connectionString: string) {
  const url = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.searchParams.has('sslmode')
      || [...url.searchParams.keys()].some((key) => key.startsWith('ssl'))) {
    throw new Error('database_url');
  }
  const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: true },
    max: 4,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 4000,
    query_timeout: 10000,
  });
  pool.on('error', () => console.error('orbit_cloud_database_idle_error'));

  const database: Database = {
    ...sql(pool),
    async transaction<T>(run: (tx: Query) => Promise<T>) {
      for (let attempt = 0; ; attempt += 1) {
        const client = await pool.connect();
        let discard = false;
        try {
          await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
          await client.query("SET LOCAL statement_timeout = '8s'");
          await client.query("SET LOCAL idle_in_transaction_session_timeout = '12s'");
          const result = await run(sql(client));
          await client.query('COMMIT');
          return result;
        } catch (error) {
          try {
            await client.query('ROLLBACK');
          } catch {
            discard = true;
          }

          const code = (error as { code?: string } | null)?.code;
          if (code !== '40001' && code !== '40P01' && code !== '57014') throw error;
          if (attempt >= 4 || code === '57014') {
            throw new ApiError(503, 'service_busy', undefined, { 'Retry-After': '1' });
          }
        } finally {
          client.release(discard);
        }
        await setTimeout(randomInt(10, 21) * 2 ** attempt);
      }
    },
  };
  return { database, close: () => pool.end() };
}
