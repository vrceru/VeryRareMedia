import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces .next/standalone — a minimal, self-contained server (own
  // node_modules trace, no full install needed) that the Dockerfile copies
  // into the runtime image. See self-hosting docs for the standalone output.
  output: "standalone",
  // Next's default gzip compression buffers output, which silently breaks
  // the Watch/Listen Together SSE streams (api/watch-party/[roomCode]/events,
  // api/listen-party/[roomCode]/events) — small event payloads sit in the
  // compression buffer instead of flushing to the browser promptly, so
  // real-time sync (play/pause/seek) never arrives even though the initial
  // snapshot eventually does. No reverse proxy compresses on this app's
  // behalf, so this trades a bit of transfer size for correct realtime sync.
  compress: false,
};

export default nextConfig;
