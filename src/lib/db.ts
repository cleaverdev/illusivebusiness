import "server-only";
import { Pool, type PoolClient } from "pg";

const globalForDb = globalThis as unknown as { illusivePool?: Pool };

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL manquant : copiez .env.example en .env.local.");
  }
  return new Pool({ connectionString, max: 10 });
}

function getPool(): Pool {
  if (!globalForDb.illusivePool) globalForDb.illusivePool = createPool();
  return globalForDb.illusivePool;
}

/**
 * Pool PostgreSQL partagé, créé à la première requête seulement : la compilation
 * (next build) ne se connecte pas à la base et n'a pas besoin de DATABASE_URL.
 */
export const db = new Proxy({} as Pool, {
  get(_target, prop) {
    const pool = getPool();
    const value = Reflect.get(pool, prop, pool);
    return typeof value === "function" ? value.bind(pool) : value;
  },
});

export type Queryable = Pick<PoolClient, "query">;

/** Exécute fn dans une transaction ; tout est annulé en cas d'erreur. */
export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
