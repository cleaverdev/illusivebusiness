import Link from "next/link";
import ui from "./ui.module.css";

export function LegalPage({ title, text }: { title: string; text: string }) {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "40px 20px 60px" }}>
      <Link href="/" className={ui.back}>
        Illusive
      </Link>
      <h1 className={ui.title} style={{ marginBottom: 20 }}>
        {title}
      </h1>
      {text.trim() ? (
        text
          .split(/\n\s*\n/)
          .map((p, i) => (
            <p key={i} style={{ marginBottom: 14, whiteSpace: "pre-line" }}>
              {p}
            </p>
          ))
      ) : (
        <p className={ui.notice}>Ce document n&apos;a pas encore été publié par Illusive.</p>
      )}
    </main>
  );
}
