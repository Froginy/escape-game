import type { NextConfig } from "next";

/*
 * Game assets in /public are content-addressed by the optimize scripts
 * (<id>.<hash>.<ext>): a changed file gets a new name, so a one-year immutable
 * cache is safe and keeps Vercel bandwidth down.
 */
const IMMUTABLE_ASSET_DIRS = [
  "/scenes",
  "/models",
  "/sounds",
  "/photos",
  "/videos",
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return IMMUTABLE_ASSET_DIRS.map((dir) => ({
      source: `${dir}/:path*`,
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
    }));
  },
};

export default nextConfig;
