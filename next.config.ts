import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Génération des pass Apple Wallet et traitement d'images : côté Node uniquement.
  serverExternalPackages: ["passkit-generator", "sharp"],
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
