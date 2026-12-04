"use client";

import { usePathname } from "next/navigation";
import { ViewTransition } from "react";

/**
 * Transition entre deux pages d'un même espace : l'ancienne page s'efface vite, la nouvelle
 * monte en place et se « tire » comme une couche de sérigraphie. Les éléments fixes (rail,
 * en-têtes, barre d'onglets) restent hors de ce bloc et ne bougent pas.
 * Les changements de paramètres d'URL (période, filtres) ne rejouent pas l'animation.
 */
export function PageTransition({ children, className }: { children: React.ReactNode; className?: string }) {
  const pathname = usePathname();
  return (
    <ViewTransition key={pathname} enter="page-in" exit="page-out" default="none">
      <div className={className}>{children}</div>
    </ViewTransition>
  );
}
