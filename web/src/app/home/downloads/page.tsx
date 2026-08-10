import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import {
  getRecentDownloads,
  VrmsNotConfiguredError,
  type DownloadActivity,
} from "@/lib/downloads/vrms";
import { logServerError } from "@/lib/logger";

const STATUS_LABELS: Record<DownloadActivity["status"], string> = {
  queued: "Queued",
  downloading: "Downloading",
  scanning: "Scanning",
  importing: "Importing",
  complete: "Complete",
  failed: "Failed",
};

export default async function DownloadsPage() {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  // Downloads exposes VRMS pipeline activity — deliberately restricted to
  // Jellyfin admins, not every signed-in member.
  if (!session.isAdmin) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/[0.02] px-8 py-10 text-center">
        <h1 className="text-2xl font-semibold text-white">Admins only</h1>
        <p className="mt-2 text-sm text-white/60">
          The Downloads page is restricted to Jellyfin administrators.
        </p>
      </div>
    );
  }

  let downloads: DownloadActivity[] = [];
  let notConfigured = false;
  let errorMessage: string | null = null;

  try {
    downloads = await getRecentDownloads();
  } catch (error) {
    if (error instanceof VrmsNotConfiguredError) {
      notConfigured = true;
    } else {
      logServerError("downloads: VRMS fetch", error);
      errorMessage = "Couldn't reach VRMS. Try again shortly.";
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Downloads</h1>
      <p className="mt-2 text-white/60">
        Recent activity from VRMS — downloads, virus scans, and library imports.
      </p>

      {notConfigured && (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-10 text-center text-white/50">
          VRMS isn&apos;t connected yet. Set <code className="text-white/70">VRMS_API_URL</code> to
          see live download activity here.
        </div>
      )}

      {errorMessage && (
        <div className="mt-8 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {errorMessage}
        </div>
      )}

      {!notConfigured && !errorMessage && downloads.length === 0 && (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-10 text-center text-white/50">
          Nothing in progress.
        </div>
      )}

      {downloads.length > 0 && (
        <div className="mt-8 space-y-2">
          {downloads.map((item) => (
            <div
              key={item.id}
              className="
                flex
                items-center
                justify-between
                rounded-xl
                border
                border-white/10
                bg-white/[0.02]
                px-5
                py-4
              "
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-white">{item.title}</p>
                <p className="text-xs text-white/40">{STATUS_LABELS[item.status]}</p>
              </div>

              {item.progressPercent !== undefined && (
                <span className="shrink-0 text-sm text-white/60">{item.progressPercent}%</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
