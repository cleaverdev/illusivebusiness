"use client";

import Link from "next/link";
import { businessSignupAction, createEstablishmentAction } from "@/app/actions/auth";
import { ActionForm, Field, SubmitButton } from "@/components/ui/Form";
import styles from "@/components/ui/ui.module.css";

export function BusinessSignupForm({ withAccount, trialDays }: { withAccount: boolean; trialDays: number }) {
  return (
    <ActionForm action={withAccount ? businessSignupAction : createEstablishmentAction}>
      {withAccount && (
        <>
          <div className={styles.row}>
            <Field label="Prénom">
              <input className={styles.input} name="firstName" autoComplete="given-name" required />
            </Field>
            <Field label="Nom">
              <input className={styles.input} name="lastName" autoComplete="family-name" required />
            </Field>
          </div>
          <Field label="E-mail professionnel">
            <input className={styles.input} type="email" name="email" autoComplete="email" required />
          </Field>
          <Field label="Mot de passe" hint="10 caractères minimum.">
            <input className={styles.input} type="password" name="password" autoComplete="new-password" minLength={10} required />
          </Field>
        </>
      )}
      <div className={styles.row}>
        <Field label="Nom du commerce">
          <input className={styles.input} name="business" autoComplete="organization" required />
        </Field>
        <Field label="Ville">
          <input className={styles.input} name="city" autoComplete="address-level2" />
        </Field>
      </div>
      <label className={styles.check}>
        <input type="checkbox" name="terms" required />
        <span>
          J&apos;accepte les{" "}
          <Link href="/conditions" className={styles.link} target="_blank">
            conditions d&apos;utilisation
          </Link>
          .
        </span>
      </label>
      <SubmitButton wide pending="Création…">
        {trialDays > 0 ? `Démarrer l'essai gratuit de ${trialDays} jours` : "Créer mon établissement"}
      </SubmitButton>
    </ActionForm>
  );
}
