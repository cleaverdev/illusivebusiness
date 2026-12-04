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

/** Pool PostgreSQL partagé (réutilisé entre les rechargements à chaud en développement). */
export const db = globalForDb.illusivePool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.illusivePool = db;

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
