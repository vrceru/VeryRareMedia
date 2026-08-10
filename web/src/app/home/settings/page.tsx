import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import PasswordForm from "@/components/settings/PasswordForm";

export default async function SettingsPage() {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Settings</h1>

      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.02] p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-white">Account</h2>

        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-white/50">Username</dt>
            <dd className="text-white">{session.jellyfinUsername}</dd>
          </div>

          <div className="flex items-center justify-between">
            <dt className="text-white/50">Role</dt>
            <dd className="text-white">
              {session.isAdmin ? (
                <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-0.5 text-xs font-medium text-[#D4AF37]">
                  Administrator
                </span>
              ) : (
                "Member"
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-6">
        <PasswordForm />
      </div>
    </div>
  );
}
