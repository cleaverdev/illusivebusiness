"use client";

import { loginAction } from "@/app/actions/auth";
import { ActionForm, Field, SubmitButton } from "./Form";
import styles from "./ui.module.css";

export function LoginForm({ space, next }: { space: "business" | "client"; next?: string }) {
  return (
    <ActionForm action={loginAction}>
      <input type="hidden" name="space" value={space} />
      {next && <input type="hidden" name="suite" value={next} />}
      <Field label="E-mail">
        <input className={styles.input} type="email" name="email" autoComplete="email" required autoFocus />
      </Field>
      <Field label="Mot de passe">
        <input className={styles.input} type="password" name="password" autoComplete="current-password" required />
      </Field>
      <SubmitButton wide pending="Connexion…">
        Se connecter
      </SubmitButton>
    </ActionForm>
  );
}
