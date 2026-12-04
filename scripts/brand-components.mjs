// Génère les composants React du logo à partir des SVG fournis par la marque.
// Les tracés sont repris tels quels (aucun redessin) ; seul le fond crème est retiré
// et la couleur passe par currentColor pour permettre la version inversée.
import { readFileSync, writeFileSync } from "node:fs";

function toComponent(src, name, viewBox) {
  const svg = readFileSync(src, "utf8");
  const paths = [...svg.matchAll(/<path ([^>]*)\/>/g)].map((m) =>
    m[1]
      .replace(/fill="#[0-9A-Fa-f]{6}"/, 'fill="currentColor"')
      .replace(/fill-rule=/g, "fillRule=")
      .replace(/clip-rule=/g, "clipRule="),
  );
  return `// Généré par scripts/brand-components.mjs depuis ${src}. Ne pas modifier à la main.
import type { SVGProps } from "react";

export function ${name}(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="${viewBox}" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
${paths.map((p) => `      <path ${p} />`).join("\n")}
    </svg>
  );
}
`;
}

writeFileSync(
  "src/components/brand/Emblem.tsx",
  toComponent("public/brand/emblem-source.svg", "Emblem", "78 51 355 411"),
);
writeFileSync(
  "src/components/brand/Wordmark.tsx",
  toComponent("public/brand/wordmark-source.svg", "Wordmark", "160 110 1440 425"),
);
console.log("Composants de marque générés.");
