import type { Metadata } from "next";
import { AuthShell } from "@/components/ui/AuthShell";
import { LoginForm } from "@/components/ui/LoginForm";

export const metadata: Metadata = { title: "Administration" };

export default function AdminLogin() {
  return (
    <AuthShell
      space="Administration"
      sideTitle="Administration Illusive."
      sideText="Formules, essai gratuit, commerçants et supervision de la plateforme."
      title="Connexion"
    >
      <LoginForm space="business" next="/admin" />
    </AuthShell>
  );
}
