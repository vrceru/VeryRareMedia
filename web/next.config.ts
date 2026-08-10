import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces .next/standalone — a minimal, self-contained server (own
  // node_modules trace, no full install needed) that the Dockerfile copies
  // into the runtime image. See self-hosting docs for the standalone output.
  output: "standalone",
};

export default nextConfig;
