import type { Metadata } from "next";
import { acceptInvitationAction } from "@/app/actions/auth";
import { AuthShell } from "@/components/ui/AuthShell";
import { ActionForm, Field, SubmitButton } from "@/components/ui/Form";
import styles from "@/components/ui/ui.module.css";
import { getCurrentUser } from "@/lib/auth";
import { sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Invitation" };

export default async function Invitation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { rows } = await db.query(
    `select i.email, i.role, e.name as establishment
       from staff_invitations i join establishments e on e.id = i.establishment_id
      where i.token_hash = $1 and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()`,
    [sha256(token)],
  );
  const invite = rows[0];
  const user = await getCurrentUser();

  return (
    <AuthShell
      space="Business"
      sideTitle="Rejoignez l'équipe."
      sideText="Vous validerez les passages des clients avec Scan Express."
      title={invite ? `Rejoindre ${invite.establishment}` : "Invitation expirée"}
      text={
        invite
          ? `Invitation ${invite.role === "manager" ? "en tant que responsable" : "en tant qu'employé"} pour ${invite.email}.`
          : "Ce lien n'est plus valable. Demandez une nouvelle invitation au responsable de l'établissement."
      }
      footer={
        invite && !user ? (
          <>
            Vous avez déjà un compte Illusive ?{" "}
            <a href={`/business/connexion?suite=${encodeURIComponent(`/business/invitation/${token}`)}`} className={styles.link}>
              Connectez-vous d&apos;abord
            </a>
          </>
        ) : undefined
      }
    >
      {invite && (
        <ActionForm action={acceptInvitationAction}>
          <input type="hidden" name="token" value={token} />
          {user ? (
            <p className={styles.notice}>
              Connecté en tant que {user.email}.
            </p>
          ) : (
            <>
              <div className={styles.row}>
                <Field label="Prénom">
                  <input className={styles.input} name="firstName" autoComplete="given-name" required />
                </Field>
                <Field label="Nom">
                  <input className={styles.input} name="lastName" autoComplete="family-name" required />
                </Field>
              </div>
              <Field label="Mot de passe" hint={`Pour le compte ${invite.email}. 10 caractères minimum.`}>
                <input className={styles.input} type="password" name="password" autoComplete="new-password" minLength={10} required />
              </Field>
            </>
          )}
          <SubmitButton wide pending="Un instant…">
            Rejoindre l&apos;équipe
          </SubmitButton>
        </ActionForm>
      )}
    </AuthShell>
  );
}
