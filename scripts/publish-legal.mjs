// Publie les textes de docs/legal/ dans platform_settings (mêmes clés que l'administration).
// Usage : node --env-file=.env.production.local scripts/publish-legal.mjs
import { readFileSync } from "node:fs";
import pg from "pg";

const docs = { legal_privacy: "docs/legal/confidentialite.txt", legal_terms: "docs/legal/conditions.txt" };
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  for (const [key, file] of Object.entries(docs)) {
    await db.query(
      `insert into platform_settings (key, value) values ($1, $2)
       on conflict (key) do update set value = excluded.value, updated_at = now()`,
      [key, JSON.stringify(readFileSync(file, "utf8").trim())],
    );
  }
  await db.query("insert into audit_log (action, details) values ('admin.legal_save', $1)", [{ source: "scripts/publish-legal.mjs" }]);
  console.log("Textes publiés.");
} finally {
  await db.end();
}
