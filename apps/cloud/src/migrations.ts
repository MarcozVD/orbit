import type { Database, Query } from './database.ts';

export const migrations = ['001_cloud.sql'] as const;

export async function migrate(db: Database, load: (name: string) => Promise<string>) {
  await db.transaction(async (tx) => {
    await tx.rows('CREATE TABLE IF NOT EXISTS cloud_migrations (name TEXT PRIMARY KEY)');
    for (const name of migrations) {
      const applied = await tx.rows('SELECT name FROM cloud_migrations WHERE name = $1', [name]);
      if (applied.length === 0) {
        await applySql(tx, await load(name));
        await tx.rows('INSERT INTO cloud_migrations (name) VALUES ($1)', [name]);
      }
    }
  });
}

async function applySql(tx: Query, migration: string) {
  // Migrations contain plain DDL statements with no embedded semicolons.
  for (const statement of migration.split(';').map((part) => part.trim()).filter(Boolean)) {
    await tx.rows(statement);
  }
}
