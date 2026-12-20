import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Skill files live outside `src/`, so make sure they ship with server output.
  outputFileTracingIncludes: {
    "/**": ["./skills/**/*", "./discovery/**/*", "./data/**/*"],
  },
  // Collections are scopes of the library now; keep old links working.
  async redirects() {
    return [
      { source: "/collections", destination: "/skills", permanent: false },
      { source: "/collections/:slug", destination: "/skills?collection=:slug", permanent: false },
    ];
  },
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
