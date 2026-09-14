// Integration point for VRMS (the Python download / virus-scan / library-import
// pipeline). VRMS owns downloading, scanning, and importing media entirely —
// this module only reads its status for the admin Downloads page; it never
// triggers or manages downloads itself.
//
// Expected contract (confirm against VRMS's actual API before going live —
// this is the shape this app expects, not a spec VRMS has committed to):
//   GET {VRMS_API_URL}/downloads/recent
//   Headers: Authorization: Bearer {VRMS_API_TOKEN}   (sent only if set)
//   Response: DownloadActivity[] as JSON.

export type DownloadStatus =
  | "queued"
  | "downloading"
  | "scanning"
  | "importing"
  | "complete"
  | "failed";

export interface DownloadActivity {
  id: string;
  title: string;
  status: DownloadStatus;
  progressPercent?: number;
  updatedAt: string;
}

export class VrmsNotConfiguredError extends Error {
  constructor() {
    super("VRMS API is not configured");
    this.name = "VrmsNotConfiguredError";
  }
}

// Matches the 8s every other outbound call in this app uses. The admin
// Downloads page awaits this during render, so without it an unresponsive
// VRMS holds that page open instead of failing to its error state.
const REQUEST_TIMEOUT_MS = 8000;

export async function getRecentDownloads(): Promise<DownloadActivity[]> {
  const apiUrl = process.env.VRMS_API_URL;

  if (!apiUrl) {
    throw new VrmsNotConfiguredError();
  }

  const token = process.env.VRMS_API_TOKEN;

  const response = await fetch(`${apiUrl}/downloads/recent`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`VRMS API responded with ${response.status}`);
  }

  return (await response.json()) as DownloadActivity[];
}
