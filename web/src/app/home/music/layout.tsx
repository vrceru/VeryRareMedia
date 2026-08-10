import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import MusicShell from "@/components/music/MusicShell";

export default async function MusicLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  return <MusicShell currentUserId={session.jellyfinUserId}>{children}</MusicShell>;
}
