import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getSystemInfo, getAllUsers, JellyfinUnreachableError } from "@/lib/jellyfin/client";
import { logServerError } from "@/lib/logger";

export default async function AdminPage() {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  if (!session.isAdmin) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/[0.02] px-8 py-10 text-center">
        <h1 className="text-2xl font-semibold text-white">Admins only</h1>
        <p className="mt-2 text-sm text-white/60">
          The Admin page is restricted to Jellyfin administrators.
        </p>
      </div>
    );
  }

  let serverName: string | null = null;
  let serverVersion: string | null = null;
  let operatingSystem: string | undefined;
  let users: Awaited<ReturnType<typeof getAllUsers>> = [];
  let errorMessage: string | null = null;

  try {
    const [info, userList] = await Promise.all([
      getSystemInfo(session.jellyfinAccessToken),
      getAllUsers(session.jellyfinAccessToken),
    ]);
    serverName = info.ServerName;
    serverVersion = info.Version;
    operatingSystem = info.OperatingSystem;
    users = userList;
  } catch (error) {
    errorMessage =
      error instanceof JellyfinUnreachableError
        ? "Couldn't reach the media server."
        : "Couldn't load server admin data.";
    logServerError("admin: dashboard", error);
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Admin</h1>
      <p className="mt-2 text-white/60">Server status and member accounts.</p>

      {errorMessage && (
        <div className="mt-8 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {errorMessage}
        </div>
      )}

      {!errorMessage && (
        <>
          <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.02] p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-white">Server</h2>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-white/50">Name</dt>
                <dd className="mt-1 text-white">{serverName}</dd>
              </div>
              <div>
                <dt className="text-white/50">Version</dt>
                <dd className="mt-1 text-white">{serverVersion}</dd>
              </div>
              <div>
                <dt className="text-white/50">OS</dt>
                <dd className="mt-1 text-white">{operatingSystem ?? "—"}</dd>
              </div>
            </dl>
          </section>

          <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-white">Members</h2>

            <div className="mt-4 space-y-1">
              {users.map((user) => (
                <div
                  key={user.Id}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 hover:bg-white/5"
                >
                  <span className="text-sm text-white">{user.Name}</span>

                  <div className="flex items-center gap-2">
                    {user.Policy?.IsAdministrator && (
                      <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-0.5 text-xs font-medium text-[#D4AF37]">
                        Admin
                      </span>
                    )}
                    {user.Policy?.IsDisabled && (
                      <span className="rounded-full border border-red-500/40 bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-300">
                        Disabled
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
