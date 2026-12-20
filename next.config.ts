import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Skill files live outside `src/`, so make sure they ship with server output.
  outputFileTracingIncludes: {
    "/**": ["./skills/**/*", "./discovery/**/*", "./data/**/*"],
  },
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
