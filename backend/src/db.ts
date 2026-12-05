import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

// One small interface over two Postgres engines:
// - "postgres": a real server (Neon) when DATABASE_URL is set
// - "pglite":   Postgres running inside Node, in memory, for the laptop and tests
export interface Db {
  kind: "postgres" | "pglite";
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<void>; // several statements, no parameters
  close(): Promise<void>;
}

export async function openDb(url = process.env.DATABASE_URL): Promise<Db> {
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    return {
      kind: "postgres",
      query: async (sql, params) => ({ rows: (await pool.query(sql, params as unknown[])).rows }),
      exec: async (sql) => {
        await pool.query(sql);
      },
      close: () => pool.end(),
    };
  }
  const lite = await PGlite.create(); // in memory: wiped every restart, which is a free demo reset
  return {
    kind: "pglite",
    query: async (sql, params) => ({ rows: (await lite.query(sql, params as unknown[])).rows as never[] }),
    exec: async (sql) => {
      await lite.exec(sql);
    },
    close: () => lite.close(),
  };
}
