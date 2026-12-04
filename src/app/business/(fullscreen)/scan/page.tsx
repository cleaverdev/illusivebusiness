import type { Metadata, Viewport } from "next";
import { requirePagePermission } from "@/lib/session";
import { Scanner } from "./Scanner";

export const metadata: Metadata = { title: "Scan Express" };
export const viewport: Viewport = { themeColor: "#111111" };

export default async function ScanPage() {
  const session = await requirePagePermission("scan");
  return <Scanner establishmentName={session.establishment.name} canOperate={session.billing.canOperate} />;
}
