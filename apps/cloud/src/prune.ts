import { postgres } from './postgres.ts';
import { prune } from './retention.ts';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');

const connection = postgres(url);
try {
  await prune(connection.database, new Date());
  console.info('orbit_cloud_retention_applied');
} catch {
  console.error('orbit_cloud_retention_failed');
  process.exitCode = 1;
} finally {
  await connection.close();
}
