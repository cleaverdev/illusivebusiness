import Link from "next/link";
import { PageTransition } from "@/components/motion/PageTransition";
import { notFound, redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { Emblem } from "@/components/brand/Emblem";
import ui from "@/components/ui/ui.module.css";
import { getCurrentUser } from "@/lib/auth";
import styles from "./admin.module.css";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/connexion");
  if (!user.isAdmin) notFound();

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>
          <span className={styles.emblemTile}>
            <Emblem className={styles.emblem} aria-hidden />
          </span>
          Administration Illusive
        </span>
        <nav className={styles.nav}>
          <Link href="/admin">Formules et essai</Link>
          <Link href="/admin/commercants">Commerçants</Link>
          <Link href="/admin/systeme">Système</Link>
          <Link href="/admin/documents">Documents légaux</Link>
        </nav>
        <form action={logoutAction}>
          <button type="submit" className={ui.buttonGhost} style={{ color: "inherit" }}>
            Se déconnecter
          </button>
        </form>
      </header>
      <div className={styles.content}>
        <PageTransition>{children}</PageTransition>
      </div>
    </div>
  );
}
