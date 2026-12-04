import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { changePasswordAction, deleteAccountAction, updateProfileAction } from "@/app/actions/client";
import { ActionForm, Field, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { getClientSession } from "@/lib/client";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Mon compte" };

export default async function Account() {
  const session = await getClientSession();
  const [{ rows: customer }, { rows: staff }] = await Promise.all([
    db.query("select phone from customers where id = $1", [session.customerId]),
    db.query("select 1 from staff_members where user_id = $1 and active limit 1", [session.user.id]),
  ]);

  return (
    <main className={ui.form} style={{ gap: 20 }}>
      <header>
        <h1 className={ui.title}>Mon compte</h1>
        <p className={ui.subtitle}>{session.user.email}</p>
      </header>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
          Profil
        </h2>
        <ActionForm action={updateProfileAction}>
          <div className={ui.row}>
            <Field label="Prénom">
              <input className={ui.input} name="firstName" defaultValue={session.user.firstName} required />
            </Field>
            <Field label="Nom">
              <input className={ui.input} name="lastName" defaultValue={session.user.lastName} required />
            </Field>
          </div>
          <Field label="Téléphone" hint="Facultatif. Visible par les commerces dont vous avez la carte.">
            <input className={ui.input} name="phone" type="tel" defaultValue={customer[0]?.phone ?? ""} />
          </Field>
          <div className={ui.actions}>
            <SubmitButton>Enregistrer</SubmitButton>
          </div>
        </ActionForm>
      </section>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
          Mot de passe
        </h2>
        <ActionForm action={changePasswordAction}>
          <Field label="Mot de passe actuel">
            <input className={ui.input} type="password" name="current" autoComplete="current-password" required />
          </Field>
          <Field label="Nouveau mot de passe" hint="10 caractères minimum. Vous serez déconnecté de tous vos appareils.">
            <input className={ui.input} type="password" name="next" autoComplete="new-password" minLength={10} required />
          </Field>
          <div className={ui.actions}>
            <SubmitButton variant="buttonSecondary">Changer le mot de passe</SubmitButton>
          </div>
        </ActionForm>
      </section>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 6 }}>
          Supprimer mon compte
        </h2>
        <p className={ui.muted} style={{ marginBottom: 12 }}>
          Votre profil, vos cartes et leur historique sont effacés définitivement. Les commerces ne verront plus votre nom. Cette action est irréversible.
        </p>
        <ActionForm action={deleteAccountAction}>
          <Field label="Mot de passe">
            <input className={ui.input} type="password" name="password" autoComplete="current-password" required />
          </Field>
          <Field label="Écrivez SUPPRIMER pour confirmer">
            <input className={ui.input} name="confirm" autoComplete="off" autoCapitalize="characters" pattern="SUPPRIMER" required />
          </Field>
          <div className={ui.actions}>
            <SubmitButton variant="buttonDanger" pending="Suppression…">
              Supprimer définitivement
            </SubmitButton>
          </div>
        </ActionForm>
      </section>

      <div className={ui.actions}>
        {staff[0] && (
          <Link href="/business" className={ui.buttonSecondary}>
            Ouvrir Illusive Business
          </Link>
        )}
        <form action={logoutAction}>
          <input type="hidden" name="space" value="client" />
          <button type="submit" className={ui.buttonDanger}>
            Se déconnecter
          </button>
        </form>
      </div>
    </main>
  );
}
