import Link from "next/link";
import ui from "@/components/ui/ui.module.css";
import { operationLabel, type OperationRow } from "@/lib/customers";
import { formatWhen } from "@/lib/format";

const TONE = {
  stamp_add: ui.badge,
  points_credit: ui.badge,
  points_debit: ui.badgeWarn,
  reward_redeem: ui.badgeOk,
} as const;

export function OperationsTable({ rows, showCustomer = true }: { rows: OperationRow[]; showCustomer?: boolean }) {
  return (
    <div className={ui.tableWrap}>
      <table className={ui.table}>
        <thead>
          <tr>
            <th scope="col">Date</th>
            {showCustomer && <th scope="col">Client</th>}
            <th scope="col">Opération</th>
            <th scope="col" className={ui.hideMobile}>Carte</th>
            <th scope="col">Solde après</th>
            <th scope="col" className={ui.hideMobile}>Par</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((op) => (
            <tr key={op.id}>
              <td style={{ whiteSpace: "nowrap" }}>{formatWhen(op.createdAt)}</td>
              {showCustomer && (
                <td>
                  <Link href={`/business/clients/${op.customerId}`}>{op.customerName}</Link>
                </td>
              )}
              <td>
                <span className={TONE[op.kind]}>{operationLabel(op.kind, op.amount)}</span>
              </td>
              <td className={ui.hideMobile}>
                {op.programName}
                {op.programVersion && <span className={ui.small}> · v{op.programVersion}</span>}
              </td>
              <td>
                {op.balanceAfter} {op.programKind === "stamps" ? "tampon(s)" : "pts"}
              </td>
              <td className={ui.hideMobile}>{op.staffName ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
