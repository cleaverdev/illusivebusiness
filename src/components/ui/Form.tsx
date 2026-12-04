"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import styles from "./ui.module.css";

export type FormState = { error?: string; success?: string } | null;
export type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;

export function SubmitButton({
  children,
  pending,
  variant = "button",
  wide,
  name,
  value,
}: {
  children: React.ReactNode;
  pending?: string;
  variant?: "button" | "buttonSecondary" | "buttonDanger";
  wide?: boolean;
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      className={`${styles[variant]} ${wide ? styles.wide : ""}`}
      disabled={status.pending}
      aria-busy={status.pending}
    >
      {status.pending ? (pending ?? "Un instant…") : children}
    </button>
  );
}

/** Formulaire relié à une action serveur, avec message d'erreur ou de confirmation. */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
}: {
  action: FormAction;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className={className ?? styles.form}
      key={resetOnSuccess && state?.success ? state.success : undefined}
    >
      {state?.error && (
        <p className={styles.error} role="alert">
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className={styles.success} role="status">
          {state.success}
        </p>
      )}
      {children}
    </form>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
      {hint && <span className={styles.hint}>{hint}</span>}
    </label>
  );
}
