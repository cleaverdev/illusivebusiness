import type { Permission } from "@/lib/session";

export type NavIcon = "dashboard" | "customers" | "cards" | "operations" | "stats" | "staff" | "settings";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  /** Permission requise ; sans permission, l'entrée est visible par tout le personnel. */
  permission?: Permission;
  /** Visible dans la barre d'onglets mobile. */
  mobile?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/business", label: "Tableau de bord", icon: "dashboard", mobile: true },
  { href: "/business/clients", label: "Clients", icon: "customers", permission: "customers.read", mobile: true },
  { href: "/business/cartes", label: "Cartes", icon: "cards", permission: "cards.manage", mobile: true },
  { href: "/business/operations", label: "Opérations", icon: "operations", permission: "operations.read", mobile: true },
  { href: "/business/statistiques", label: "Statistiques", icon: "stats", permission: "stats.read" },
  { href: "/business/employes", label: "Employés", icon: "staff", permission: "staff.manage" },
  { href: "/business/reglages", label: "Réglages", icon: "settings", permission: "settings.manage", mobile: true },
];

export function navFor(permissions: Iterable<Permission>) {
  const granted = new Set(permissions);
  return NAV_ITEMS.filter((item) => !item.permission || granted.has(item.permission));
}
