// Server-side logging. VRS Doc 2/3 require operational failures to be traceable
// rather than silently collapsed into a generic error response.

export function logServerError(scope: string, error: unknown): void {
  const detail =
    error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.error(`[${new Date().toISOString()}] ${scope} — ${detail}`);
}
