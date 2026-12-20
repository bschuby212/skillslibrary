import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Skill files live outside `src/`, so make sure they ship with server output.
  outputFileTracingIncludes: {
    "/**": ["./skills/**/*", "./data/**/*"],
  },
  // Collections are scopes of the library now, and Discover was removed; keep old links working.
  async redirects() {
    return [
      { source: "/discover", destination: "/skills", permanent: false },
      { source: "/collections", destination: "/skills", permanent: false },
      { source: "/collections/:slug", destination: "/skills?collection=:slug", permanent: false },
    ];
  },
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
