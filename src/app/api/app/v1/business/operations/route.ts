import { businessAuth } from "@/lib/app-api/business";
import { json } from "@/lib/app-api/http";
import { listOperations } from "@/lib/customers";
import { db } from "@/lib/db";

const PAGE = 40;

/** Historique des opérations, filtrable par type et par membre de l'équipe. */
export async function GET(req: Request) {
  const auth = await businessAuth(req, "operations.read");
  if (!auth.ok) return auth.response;
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const establishmentId = auth.session.establishment.id;
  const [{ rows, total }, staff] = await Promise.all([
    listOperations(establishmentId, {
      page,
      pageSize: PAGE,
      kind: url.searchParams.get("kind") ?? undefined,
      staffId: url.searchParams.get("staffId") ?? undefined,
    }),
    db.query(
      `select s.id, u.first_name || ' ' || u.last_name as name from staff_members s join users u on u.id = s.user_id
        where s.establishment_id = $1 order by u.first_name`,
      [establishmentId],
    ),
  ]);
  return json({
    operations: rows.map((o) => ({
      id: o.id,
      createdAt: o.createdAt,
      customerId: o.customerId,
      customerName: o.customerName,
      programName: o.programName,
      kind: o.kind,
      amount: o.amount,
      balanceAfter: o.balanceAfter,
      staffName: o.staffName,
    })),
    total,
    page,
    pageSize: PAGE,
    staff: staff.rows,
  });
}
