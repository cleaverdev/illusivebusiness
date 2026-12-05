// Crée les comptes de démonstration pour l'équipe de validation d'Apple (App Review) :
// un commerce de test, clairement nommé comme tel, avec une carte publiée, et un client
// qui possède déjà cette carte (3 tampons). Les identifiants sont écrits dans
// review-demo.local.txt (ignoré par Git), jamais affichés.
// Usage : node --env-file=.env.production.local scripts/seed-review-demo.mjs
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { writeFileSync } from "node:fs";
import pg from "pg";

const CLIENT_EMAIL = "review-client@example.com";
const MERCHANT_EMAIL = "review-commerce@example.com";
const NAME = "Café Démo (compte de test)";

const scrypt = (pw, salt) =>
  new Promise((res, rej) =>
    scryptCb(pw, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))),
  );
async function hash(pw) {
  const salt = randomBytes(16);
  return `scrypt$16384$8$1$${salt.toString("base64")}$${(await scrypt(pw, salt)).toString("base64")}`;
}
const password = () => randomBytes(9).toString("base64url");
const code = () => Array.from(randomBytes(8), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows: exists } = await db.query("select 1 from users where email in ($1, $2)", [CLIENT_EMAIL, MERCHANT_EMAIL]);
if (exists[0]) {
  console.error("Les comptes de démonstration existent déjà.");
  await db.end();
  process.exit(1);
}

const clientPw = password();
const merchantPw = password();
const joinCode = code();
await db.query("begin");
try {
  const { rows: mu } = await db.query(
    "insert into users (email, password_hash, first_name, last_name) values ($1, $2, 'Compte', 'Démo commerce') returning id",
    [MERCHANT_EMAIL, await hash(merchantPw)],
  );
  const { rows: m } = await db.query(
    "insert into merchants (name, plan_code, subscription_status, trial_ends_at) values ($1, 'pro', 'trialing', now() + interval '365 days') returning id",
    [NAME],
  );
  const { rows: e } = await db.query(
    "insert into establishments (merchant_id, name, city, join_code) values ($1, $2, 'Lyon', $3) returning id",
    [m[0].id, NAME, joinCode],
  );
  const { rows: s } = await db.query(
    "insert into staff_members (establishment_id, user_id, role) values ($1, $2, 'owner') returning id",
    [e[0].id, mu[0].id],
  );
  const { rows: p } = await db.query("insert into programs (establishment_id, kind) values ($1, 'stamps') returning id", [e[0].id]);
  const design = {
    background: "#CE2C37",
    foreground: "#F5EFDC",
    label: "#F3D9D2",
    stampShape: "round",
    logoText: "Café Démo",
    logoMediaId: null,
    stripMediaId: null,
  };
  const { rows: v } = await db.query(
    `insert into program_versions (program_id, version, name, description, reward_label, stamps_required, terms, design, created_by, published_at)
     values ($1, 1, 'Carte café', 'Carte de démonstration pour la vérification de l''app.', 'Un café offert', 10,
             'Compte de test, sans valeur commerciale.', $2, $3, now()) returning id`,
    [p[0].id, design, s[0].id],
  );
  await db.query("update programs set status = 'published', published_version = $2 where id = $1", [p[0].id, v[0].id]);

  const { rows: cu } = await db.query(
    "insert into users (email, password_hash, first_name, last_name) values ($1, $2, 'Compte', 'Démo client') returning id",
    [CLIENT_EMAIL, await hash(clientPw)],
  );
  const { rows: c } = await db.query("insert into customers (user_id) values ($1) returning id", [cu[0].id]);
  const { rows: mem } = await db.query(
    "insert into memberships (program_id, customer_id, stamps, last_visit_at) values ($1, $2, 3, now() - interval '3 days') returning id",
    [p[0].id, c[0].id],
  );
  for (let i = 1; i <= 3; i++) {
    await db.query(
      `insert into transactions (membership_id, program_version_id, staff_member_id, kind, amount, balance_after, idempotency_key, created_at)
       values ($1, $2, $3, 'stamp_add', 1, $4, $5, now() - make_interval(days => $6))`,
      [mem[0].id, v[0].id, s[0].id, i, `review-demo-${mem[0].id}-${i}`, (4 - i) * 3],
    );
  }
  await db.query("commit");
} catch (err) {
  await db.query("rollback");
  await db.end();
  throw err;
}
await db.end();

writeFileSync(
  "review-demo.local.txt",
  "Comptes de démonstration pour Apple App Review (ne pas publier)\n\n" +
    `App iPhone (client)\n  E-mail : ${CLIENT_EMAIL}\n  Mot de passe : ${clientPw}\n\n` +
    `Espace commerce (site https://illusivebusiness.vercel.app/business)\n  E-mail : ${MERCHANT_EMAIL}\n  Mot de passe : ${merchantPw}\n\n` +
    `Code d'affiche du commerce de test : ${joinCode}\n`,
  { mode: 0o600 },
);
console.log(`Comptes créés. Code d'affiche : ${joinCode}. Identifiants dans review-demo.local.txt`);
