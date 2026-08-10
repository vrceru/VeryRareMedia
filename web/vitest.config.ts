import { defineConfig } from "vitest/config";

// Node environment only — these are unit tests for server-side pure logic
// (in-memory stores, rate limiting, data mappers), not React components, so
// jsdom/@testing-library aren't needed here.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
