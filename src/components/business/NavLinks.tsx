"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartColumn,
  CreditCard,
  LayoutDashboard,
  ReceiptText,
  Settings,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { NavIcon, NavItem } from "./nav";
import styles from "./shell.module.css";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  customers: UsersRound,
  cards: CreditCard,
  operations: ReceiptText,
  stats: ChartColumn,
  staff: UserRound,
  settings: Settings,
};

function isActive(pathname: string, href: string) {
  return href === "/business" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function RailNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <ul className={styles.railNav}>
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className={styles.railLink}
              aria-current={active ? "page" : undefined}
              title={item.label}
            >
              {active && <span className={styles.railIndicator} style={{ viewTransitionName: "nav-indicator" }} aria-hidden />}
              <Icon size={19} strokeWidth={2} aria-hidden className={styles.railIcon} />
              <span className={styles.railLabel}>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function TabBar({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className={styles.tabBar} aria-label="Navigation principale">
      {items
        .filter((item) => item.mobile)
        .map((item) => {
          const Icon = ICONS[item.icon];
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={styles.tab}
              aria-current={active ? "page" : undefined}
            >
              <span className={styles.tabIconWrap}>
                {active && <span className={styles.tabIndicator} style={{ viewTransitionName: "tab-indicator" }} aria-hidden />}
                <Icon size={20} strokeWidth={2} aria-hidden className={styles.tabIcon} />
              </span>
              <span>{item.href === "/business" ? "Accueil" : item.label}</span>
            </Link>
          );
        })}
    </nav>
  );
}
