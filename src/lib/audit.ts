import "server-only";
import { db, type Queryable } from "./db";

export interface AuditEntry {
  userId?: string | null;
  establishmentId?: string | null;
  action: string;
  details?: Record<string, unknown>;
  ip?: string | null;
}

/** Journal d'audit : connexions, scans, opérations, modifications de cartes et d'équipe. */
export async function audit(entry: AuditEntry, client: Queryable = db) {
  await client.query(
    "insert into audit_log (user_id, establishment_id, action, details, ip) values ($1, $2, $3, $4, $5)",
    [entry.userId ?? null, entry.establishmentId ?? null, entry.action, entry.details ?? {}, entry.ip ?? null],
  );
}
