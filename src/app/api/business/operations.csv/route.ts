import { audit } from "@/lib/audit";
import { listOperations, operationLabel } from "@/lib/customers";
import { getBusinessSession } from "@/lib/session";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  // Neutralise les formules dans les tableurs et échappe les guillemets.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const session = await getBusinessSession();
  if (!session.permissions.has("operations.read")) return new Response("Accès refusé", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const { rows } = await listOperations(session.establishment.id, {
    pageSize: 50_000,
    kind: sp.get("type") ?? undefined,
    staffId: sp.get("employe") ?? undefined,
    from: sp.get("du") ?? undefined,
    to: sp.get("au") ?? undefined,
  });
  await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "operations.export", details: { rows: rows.length } });

  const header = ["Date", "Client", "Opération", "Quantité", "Carte", "Version", "Solde après", "Employé"];
  const lines = rows.map((r) =>
    [
      new Date(r.createdAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" }),
      r.customerName,
      operationLabel(r.kind, r.amount),
      r.amount,
      r.programName,
      r.programVersion ?? "",
      r.balanceAfter,
      r.staffName ?? "",
    ]
      .map(cell)
      .join(";"),
  );
  const body = "﻿" + [header.map(cell).join(";"), ...lines].join("\r\n");
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="operations-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
