import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import type { Database, Parameter, Query } from '../src/database.ts';
import { migrate } from '../src/migrations.ts';

export async function memoryDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  let pending: Promise<unknown> = Promise.resolve();

  const query: Query = {
    async rows<Row>(statement: string, params: readonly Parameter[] = []) {
      const bindings = Object.fromEntries(params.map((value, index) => [`$${index + 1}`, value]));
      return sqlite.prepare(statement).all(bindings) as Row[];
    },
  };

  function queue<T>(run: () => Promise<T>) {
    const done = pending.then(run);
    pending = done.catch(() => undefined);
    return done;
  }

  const database: Database = {
    rows(sql, params) {
      return queue(() => query.rows(sql, params));
    },
    transaction(run) {
      return queue(async () => {
        sqlite.exec('BEGIN');
        try {
          const result = await run(query);
          sqlite.exec('COMMIT');
          return result;
        } catch (error) {
          sqlite.exec('ROLLBACK');
          throw error;
        }
      });
    },
  };

  await migrate(database, (name) => readFile(new URL(`../migrations/${name}`, import.meta.url), 'utf8'));
  return { database, close: () => sqlite.close() };
}
