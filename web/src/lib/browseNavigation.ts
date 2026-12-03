export function browseBackTarget(current: URL, previous?: string | null): string | null {
  if (previous) {
    const prior = new URL(previous, current);
    if (prior.origin === current.origin && /^\/home(?:\/|$)/.test(prior.pathname) && prior.href !== current.href) {
      return null;
    }
  }

  if (current.pathname.startsWith("/home/music/")) return "/home/music";
  if (current.pathname.startsWith("/home/games/")) return "/home/games";
  return "/home";
}
