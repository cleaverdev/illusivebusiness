import { businessAuth } from "@/lib/app-api/business";
import { json } from "@/lib/app-api/http";
import { listCustomers, PAGE_SIZE, type CustomerFilter } from "@/lib/customers";

const FILTERS: CustomerFilter[] = ["all", "recompense", "inactifs", "nouveaux"];

/** Clients de l'établissement, avec recherche et filtres (25 par page). */
export async function GET(req: Request) {
  const auth = await businessAuth(req, "customers.read");
  if (!auth.ok) return auth.response;
  const url = new URL(req.url);
  const filter = FILTERS.find((f) => f === url.searchParams.get("filter")) ?? "all";
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const { rows, total } = await listCustomers(auth.session.establishment.id, {
    q: (url.searchParams.get("q") ?? "").slice(0, 100),
    filter,
    page,
  });
  return json({ customers: rows, total, page, pageSize: PAGE_SIZE });
}
