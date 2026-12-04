import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { joinProgramAction } from "@/app/actions/client";
import { Emblem } from "@/components/brand/Emblem";
import { Wordmark } from "@/components/brand/Wordmark";
import { CardFace } from "@/components/cards/CardVisuals";
import { ActionForm, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { getCurrentUser } from "@/lib/auth";
import { normalizeDesign } from "@/lib/cards";
import { db } from "@/lib/db";
import styles from "./rejoindre.module.css";

export const metadata: Metadata = { title: "Rejoindre le programme de fidélité" };

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[A-Z0-9]{6,12}$/.test(code)) notFound();
  const { rows: etab } = await db.query("select id, name, city from establishments where join_code = $1", [code]);
  if (!etab[0]) notFound();
  const user = await getCurrentUser();

  const { rows: programs } = await db.query(
    `select p.id, p.kind, v.name, v.description, v.reward_label, v.stamps_required, v.points_required, v.design,
            ${user ? `(select m.id from memberships m join customers c on c.id = m.customer_id
                        where m.program_id = p.id and c.user_id = $2 and m.revoked_at is null)` : "null"} as membership_id
       from programs p join program_versions v on v.id = p.published_version
      where p.establishment_id = $1 and p.status = 'published'
      order by p.created_at`,
    user ? [etab[0].id, user.id] : [etab[0].id],
  );
  const here = `/rejoindre/${code}`;

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <span className={styles.emblemTile}>
          <Emblem className={styles.emblem} aria-hidden />
        </span>
        <Wordmark className={styles.wordmark} role="img" aria-label="Illusive" />
      </header>
      <main className={styles.main}>
        <h1 className={ui.title}>{etab[0].name}</h1>
        <p className={ui.subtitle}>
          {programs.length === 0
            ? "Ce commerce n'a pas encore de carte de fidélité disponible."
            : "Ajoutez la carte à votre portefeuille Illusive, puis à Apple Wallet. Présentez-la à chaque passage."}
        </p>

        {!user && programs.length > 0 && (
          <div className={styles.auth}>
            <Link href={`/client/inscription?suite=${encodeURIComponent(here)}`} className={ui.button}>
              Créer mon compte
            </Link>
            <Link href={`/client/connexion?suite=${encodeURIComponent(here)}`} className={ui.buttonSecondary}>
              J&apos;ai déjà un compte
            </Link>
          </div>
        )}

        <ul className={styles.list}>
          {programs.map((p) => {
            const required = (p.kind === "stamps" ? p.stamps_required : p.points_required) as number;
            return (
              <li key={p.id} className={styles.item}>
                <CardFace
                  kind={p.kind}
                  name={p.name}
                  rewardLabel={p.reward_label}
                  required={required}
                  balance={0}
                  design={normalizeDesign(p.design)}
                  establishmentName={etab[0].name}
                />
                {p.description && <p className={ui.muted}>{p.description}</p>}
                {user &&
                  (p.membership_id ? (
                    <Link href={`/client/cartes/${p.membership_id}`} className={ui.buttonSecondary}>
                      Déjà dans mon portefeuille
                    </Link>
                  ) : (
                    <ActionForm action={joinProgramAction}>
                      <input type="hidden" name="code" value={code} />
                      <input type="hidden" name="programId" value={p.id} />
                      <SubmitButton wide pending="Ajout…">
                        Ajouter à mon portefeuille
                      </SubmitButton>
                    </ActionForm>
                  ))}
              </li>
            );
          })}
        </ul>
        {user && (
          <p className={ui.small}>
            Connecté en tant que {user.firstName} {user.lastName}. Le commerce verra votre nom et votre e-mail.
          </p>
        )}
      </main>
    </div>
  );
}
