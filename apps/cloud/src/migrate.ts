import { readFile } from 'node:fs/promises';
import { migrate } from './migrations.ts';
import { postgres } from './postgres.ts';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');

const connection = postgres(url);
try {
  await migrate(connection.database, (name) => readFile(new URL(`../migrations/${name}`, import.meta.url), 'utf8'));
  console.info('orbit_cloud_migrations_applied');
} catch {
  console.error('orbit_cloud_migration_failed');
  process.exitCode = 1;
} finally {
  await connection.close();
}
