// Applique, dans l'ordre, les migrations SQL de db/migrations non encore appliquées.
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL manquant (voir .env.example).");

const client = new pg.Client({ connectionString: url });
await client.connect();

const exists = await client.query("select to_regclass('public.schema_migrations') as t");
const applied = new Set(
  exists.rows[0].t
    ? (await client.query("select version from schema_migrations")).rows.map((r) => r.version)
    : [],
);

for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
  if (applied.has(file)) continue;
  await client.query("begin");
  try {
    await client.query(readFileSync(`db/migrations/${file}`, "utf8"));
    await client.query("insert into schema_migrations (version) values ($1)", [file]);
    await client.query("commit");
    console.log(`Migration appliquée : ${file}`);
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}

await client.end();
