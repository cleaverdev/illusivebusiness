// Donne l'accès à l'administration Illusive à un compte existant.
// Usage : npm run admin:grant -- adresse@exemple.fr
import pg from "pg";

const email = process.argv[2];
if (!email) {
  console.error("Usage : npm run admin:grant -- adresse@exemple.fr");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rowCount } = await client.query("update users set is_admin = true where email = $1", [email.toLowerCase()]);
await client.end();

if (!rowCount) {
  console.error(`Aucun compte pour ${email}. Créez d'abord le compte depuis l'application.`);
  process.exit(1);
}
console.log(`${email} a maintenant accès à /admin.`);
