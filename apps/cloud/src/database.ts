export type Parameter = string | number | null;

export interface Query {
  rows<Row>(sql: string, params?: readonly Parameter[]): Promise<Row[]>;
}

export interface Database extends Query {
  transaction<T>(run: (tx: Query) => Promise<T>): Promise<T>;
}

export async function first<Row>(db: Query, sql: string, params?: readonly Parameter[]) {
  return (await db.rows<Row>(sql, params))[0];
}
