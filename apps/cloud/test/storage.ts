import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { migrate } from '../src/migrations.ts';
import { postgres } from '../src/postgres.ts';
import { memoryDatabase } from './memory.ts';

export async function testDatabase() {
  const connectionString = process.env.ORBIT_TEST_DATABASE_URL;
  if (!connectionString) return memoryDatabase();

  const url = new URL(connectionString);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.pathname !== '/orbit_cloud_test' || url.search) {
    throw new Error('ORBIT_TEST_DATABASE_URL must use the dedicated local database orbit_cloud_test');
  }
  const namespace = `t_${randomUUID().replaceAll('-', '')}`;
  const admin = postgres(connectionString);
  // This identifier is generated entirely by the test. No request data is used.
  await admin.database.rows(`CREATE SCHEMA ${namespace}`);
  url.searchParams.set('options', `-c search_path=${namespace}`);
  const connection = postgres(url.href);

  const close = async () => {
    await connection.close();
    try {
      await admin.database.rows(`DROP SCHEMA ${namespace} CASCADE`);
    } finally {
      await admin.close();
    }
  };
  try {
    const load = (name: string) => readFile(new URL(`../migrations/${name}`, import.meta.url), 'utf8');
    await migrate(connection.database, load);
    await migrate(connection.database, load);
    return { database: connection.database, close };
  } catch (error) {
    await close();
    throw error;
  }
}
