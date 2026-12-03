import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getUserViews } from "@/lib/jellyfin/client";
import { isBrowsableLibrary } from "@/lib/jellyfin/mappers";
import BrowseLayoutClient from "@/app/home/BrowseLayoutClient";

import ProfileMenu from "@/components/media/browse/ProfileMenu";

export default async function BrowseLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  let libraries: { id: string; name: string }[] = [];

  try {
    const views = await getUserViews(session.jellyfinUserId, session.jellyfinAccessToken);
    libraries = views
      .filter(isBrowsableLibrary)
      .map((view) => ({ id: view.Id, name: view.Name }));
  } catch {
    libraries = [];
  }

  return (
    <BrowseLayoutClient
      accountId={session.jellyfinUserId}
      libraries={libraries}
      username={session.jellyfinUsername}
      isAdmin={session.isAdmin}
      profile={<ProfileMenu username={session.jellyfinUsername} isAdmin={session.isAdmin} />}
    >
      {children}
    </BrowseLayoutClient>
  );
}
