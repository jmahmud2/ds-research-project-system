import type { NextConfig } from "next";

/**
 * Public URL prefix so this app can share a hostname later (Apache DocumentRoot stays at `/`).
 * Override with NEXT_PUBLIC_BASE_PATH="" for a laptop that must stay at the site root.
 */
const appBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/research";

const nextConfig: NextConfig = {
  basePath: appBasePath || undefined,
  env: {
    NEXT_PUBLIC_BASE_PATH: appBasePath,
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: "http://127.0.0.1:3021/api/:path*" }];
  },
  async redirects() {
    if (!appBasePath) return [];
    return [{ source: "/", destination: appBasePath, permanent: false, basePath: false }];
  },
};

export default nextConfig;
