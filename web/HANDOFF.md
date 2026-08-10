# VeryRare Media — Handoff Notes

Written mid-session so another agent (or a fresh session) can pick this up without re-deriving context. Read this before touching anything.

## What this project is

Self-hosted "premium streaming" front-end for a real Jellyfin server, built with Next.js App Router + TypeScript + Tailwind + Framer Motion. Black/gold(`#D4AF37`)/red premium cinematic brand. See `CLAUDE.md` at repo root for the standing project rules (layered architecture, strict TS, no shortcuts).

## Environment / how to run

- `web/.env.local` (gitignored, already populated for this dev setup):
  - `JELLYFIN_URL=http://localhost:8096` — the user has a local tunnel/port-forward mapping this to their real Jellyfin server (`192.168.1.240:8096`, public-facing as `https://jelly.veryraresociety.dev`). **This only resolves on the user's own machine** — if you're in a sandboxed environment, `localhost:8096` will NOT be reachable. Check with `curl -s http://localhost:8096/System/Info/Public` before assuming it's unreachable — it may actually work if you're running in the same shell as the user's dev server (see "Sandboxing lesson" below).
  - `SESSION_SECRET` — random hex, already generated, fine as-is for dev.
  - `COOKIE_SECURE=false` — leave false for local http dev; must become `true` once this is ever served over HTTPS.
- Run: `npm run dev` (Turbopack). Build: `npm run build` (do this after every change — it's the fastest signal something's wrong; TypeScript errors are cheap to catch here vs. discovering at runtime).
- **Test account**: Jellyfin user `test` / password `test12345` exists on the real server, created by the user specifically for this work. Use it for live verification — see "Verification pattern" below.

### Sandboxing lesson (don't re-learn this the hard way)

Earlier in this session I incorrectly told the user their Jellyfin server was unreachable from "the sandbox" and suggested exposing it via a public tunnel. That was wrong — the Bash/PowerShell tool in this environment runs on the **same machine** as the user's dev server, so `localhost:8096` (their tunnel) and `localhost:3000` (the Next.js dev server) are both directly reachable via `curl` from tool calls. Always verify reachability directly (`curl -s -o /dev/null -w "%{http_code}" http://localhost:8096/System/Info/Public`) before concluding you can't reach something.

### Verification pattern that actually works

Don't rely on the embedded Browser pane alone for auth-gated flows — cookies/sessions are easier to verify precisely with `curl` and a cookie jar:

```bash
rm -f /tmp/lj.txt
curl -s -c /tmp/lj.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"test","password":"test12345"}'
curl -s -b /tmp/lj.txt http://localhost:3000/home   # should be 200, not a 307 to /signin
curl -s -b /tmp/lj.txt http://localhost:3000/api/jellyfin/music/albums
```

This is how every real bug this session was actually caught — the Browser pane's console/log tools have a stale-buffer problem (see below) that curl doesn't.

**Known tool quirk**: `read_console_messages` and `preview_logs` in the Browser pane tools can return **stale, historical entries** mixed in with current ones, including errors from code that no longer exists. Don't trust a single error message at face value — check the line/file it references still exists, and prefer opening a **fresh tab** (`tabs_create`) over reusing an old one when debugging, since old tabs accumulate console history indefinitely.

Reconfirmed later in a different form: a Browser-pane tab that had been open a while through several dev-server restarts got genuinely **stuck redirecting to `/signin` after a successful login** (the `POST /api/auth/login` showed `200` in network requests, cookie and all — the tab just wouldn't navigate off `/signin` afterward, including on a manual follow-up navigation). Not a real regression — a brand-new tab against the exact same running server logged in and navigated fine immediately. If a login/redirect flow ever looks broken in the Browser pane, open a fresh tab before concluding it's a real bug.

## Current state (what's real vs. mock)

**This table was stale for a long time — it used to say Playlists/Genres/real playback were mock. They aren't anymore.** Trust this version, but re-verify against the actual code before relying on it for anything consequential; it will go stale again the moment someone forgets to update it.

| Area | Status |
|---|---|
| Auth (login/session/logout) | **Real**, rate-limited, constant-time login response |
| Movies/Shows/Anime (whatever libraries exist on the server) | **Real** — dynamic library list, browsing, detail modal, search |
| Real on-demand playback (movies/episodes) | **Real** — `/watch/[itemId]`, Jellyfin PlaybackInfo negotiation, HLS via hls.js |
| Music — Albums/Artists/Playlists/Genres, all Library modes | **Real** |
| Music — Liked Songs, Following, Watchlist favorites | **Real** — all three go through Jellyfin's FavoriteItems endpoint now, not `localStorage` |
| Music player | Full queue/shuffle/repeat/lyrics/cast/mini-player, and now persists across the whole app (not just the Music tab) — see `BrowseLayoutClient.tsx` |
| Watch Together | **Real** — SSE-backed synced watch parties with chat, `src/lib/watchParty/` |
| Listen Together | **Real** — same model adapted for a shared music queue, `src/lib/listenParty/` |
| Games | **Real, download-only** — browses a real filesystem-backed library (`GAMES_LIBRARY_PATH`, see `src/lib/games/scanner.ts`) and serves the actual file with real byte-range support; no in-browser emulation and never will be (family plays downloads in their own local emulator like PCSX2/RetroArch — settled decision, not up for revisiting). Cover art auto-fetches from SteamGridDB (`src/lib/games/coverArt.ts`, `STEAMGRIDDB_API_KEY`) when there's no local `cover.jpg` — the only way flat-file games (no per-game folder) ever get art at all. Verified live against the user's real PS2 library. |
| Live TV | **Real** — channel list, logos, search, real playback. No EPG/guide data (server has no listing provider configured, so `/LiveTv/Programs` returns 0) |
| User data still not real | Continue Watching relies on Jellyfin's own resume tracking only — there's no unified cross-app "pick up where you left off" row yet |
| Movies/Shows/Anime home hero | **Real** — `FeaturedMediaHero`, featuring the newest item from the first non-empty library |

## Production-readiness additions (this pass)

- `next.config.ts` sets `output: "standalone"`; a `Dockerfile`/`.dockerignore`/`docker-compose.yml` now exist at the repo root of `web/`. **Must run as a single replica** — see the in-memory-state note below, it's the same constraint as always, just now also written on the Dockerfile itself.
- `src/proxy.ts` (Next 16 renamed `middleware.ts` → `proxy.ts`) does a stateless session-*cookie-presence* check on `/home/:path*` and `/watch/:path*`, redirecting to `/signin` if the cookie is missing entirely. This is **not** real session validation — it deliberately doesn't touch `session.ts`'s in-memory Map, per Next's own proxy docs warning against relying on shared modules/globals there. Real validation still lives exactly where it always did: `getSession()`/`requireSession()` in each layout/route.
- `src/instrumentation.ts` logs a startup error if `NODE_ENV=production` and `COOKIE_SECURE` isn't `"true"` — the easy-to-forget deploy switch now can't fail silently.
- `src/lib/auth/partyRateLimit.ts` caps Watch/Listen Together room creation per account (10 per 5 minutes) so the in-memory room store can't be spammed unbounded.
- A real test harness: Vitest (`npm test`), unit tests for `watchParty/store.ts`, `listenParty/store.ts`, `rateLimit.ts`, `partyRateLimit.ts`, and the Jellyfin mappers. This is a start, not coverage — there's no component/integration testing yet.
- `npm audit fix` (no `--force`) applied — two patch-level vulns cleared. **Not applied**: the Next.js/postcss/sharp advisories, which only resolve via `npm audit fix --force` and would bump Next to `16.3.0`, outside `package.json`'s stated range. Given how much this session had to research about this exact pinned Next version's breaking changes (see the top of this doc and `AGENTS.md`), don't do that bump casually — treat it as its own deliberate task with a full re-verification pass, not something to run reflexively.
- **Known build warning, not fixed, low priority**: `npm run build` prints a Turbopack "Encountered unexpected file in NFT list" warning tracing through `src/lib/games/scanner.ts`. Cause: `GAMES_LIBRARY_PATH` is only known at runtime (an external, often-outside-the-project path), so Next's output-file-tracer can't statically bound the `fs.readdir`/`fs.readFile`/`fs.createReadStream` calls in the scanner and the download/image routes, and conservatively traces the *whole project* into `.next/standalone` instead of a minimal set. The build's own suggested fix (`turbopackIgnore` comments) does **not** actually work here — checked against `node_modules/next/dist/docs/01-app/03-api-reference/08-turbopack.md`, that comment only affects dynamic `import()`/`require()` calls, not plain `fs` calls, so it's a dead end, not something left half-applied. Net effect: the standalone Docker image is larger than it should be (includes more of the project than strictly necessary) but is still **functionally correct** — nothing is broken, this is a build-output-size concern only. Worth a real fix (likely `outputFileTracingExcludes`/`outputFileTracingIncludes` in `next.config.ts`, scoped per affected route) if image size ever actually matters for this deployment; not urgent for a single-family self-hosted box.

## Architecture patterns established this session (follow these, don't reinvent)

### 1. Real-data-with-mock-fallback pattern (Album/Artist detail pages)

`src/app/home/music/album/[albumId]/page.tsx` and `.../artist/[artistId]/page.tsx` both do this: try the **mock** lookup first (`getAlbumById`/`getArtistById` from `lib/music.ts`, synchronous). If that returns nothing, fetch the **real** Jellyfin data client-side and render a separate, simpler local component (`RealAlbumDetail`/`RealArtistDetail`, defined at the top of the same file) instead. This lets real and mock IDs coexist on the same route without a parallel URL scheme, and keeps the mock rendering path completely untouched (zero regression risk). Extend this same pattern for Playlist/Genre pages when you get to them.

### 2. New real-data API routes, all under `src/app/api/jellyfin/`

Pattern for every one of these: `requireSession()` → 401 if none, try/catch around the Jellyfin calls, `JellyfinUnreachableError` → 502, `JellyfinError` → its own status, generic catch → 500. Copy `src/app/api/jellyfin/music/album/[albumId]/route.ts` as the template — it's the cleanest example.

Existing routes: `image/[itemId]`, `items/[itemId]`, `search`, `music/albums`, `music/album/[albumId]`, `music/artists`, `music/artist/[artistId]`.

### 3. `lib/jellyfin/client.ts` — the only place that talks to Jellyfin's HTTP API

Server-only (never import from a `"use client"` file — it reads `process.env.JELLYFIN_URL`). `getItems()` is generic and reusable — it now supports `parentId`, `includeItemTypes`, `searchTerm`, and `artistIds` filters. Add new filter params here rather than writing raw fetches elsewhere.

### 4. `lib/jellyfin/mappers.ts` (movies/shows) vs `lib/jellyfin/musicMappers.ts` (music) — kept separate

Movies/Shows mapper produces a `MediaItem` shape consumed by the generic `MediaCard`/`MediaDetailModal`. Music mapper produces `RealAlbum`/`RealTrack`/`RealArtist` — deliberately **not** reusing the mock `Album`/`Track`/`Artist` types from `lib/music.ts`. Real playback is wired up now (`MusicPlayerContext`'s `PlayerTrack` is its own third shape, structurally compatible with `RealTrack` but decoupled from it on purpose), but the mock types from `lib/music.ts` are still around for whatever hasn't been fully migrated — check before assuming a given page is real.

### 5. `Row` component now supports two APIs — know which one to use

`src/components/media/browse/Row.tsx` originally only took `items` + a `renderItem` callback. That **breaks** when the parent is a Server Component (functions can't cross the Server→Client boundary — this caused a real 500 this session, see below). Row now also accepts `children` (pre-rendered elements). Use `children` when the parent is/might become a Server Component; the old `items`+`renderItem` form still works fine for client-only pages. Don't "clean this up" by picking one — both are load-bearing for different callers.

### 6. In-memory server state MUST be pinned to `globalThis`

`src/lib/auth/session.ts` and `src/lib/auth/rateLimit.ts` both do this:

```ts
const globalForX = globalThis as unknown as { __vrmX?: Map<...> };
const store = globalForX.__vrmX ?? new Map();
globalForX.__vrmX = store;
```

This is **not optional stylistic preference** — without it, Next.js/Turbopack dev can load the module as separate instances for Route Handlers vs. Server Components, silently splitting the "shared" Map in two. This caused a real bug this session (login succeeded, session cookie set correctly, but the very next request couldn't find the session — 307 loop back to `/signin`). If you add any other module-level mutable state on the server, use this pattern or you will hit the same bug.

## Bugs fixed this session (context in case they resurface)

1. **Session not persisting** — the `globalThis` issue above.
2. **`/home` 500 crash** — `Row`'s `renderItem` function prop passed from a Server Component. Fixed via the `children` API (see #5 above).
3. **Post-login navigation stuck on `/signin`** — `router.push()` immediately followed by `router.refresh()` in the signin page was racing/interrupting itself. Fixed by using a hard `window.location.href = "/home"` instead (same fix applied to sign-out). If you're tempted to "improve" this back to client-side routing, test very deliberately — this was hard to pin down.
4. **Every "View All" link in Music/Games was 404ing** — an earlier `/browse` → `/home` rename script (regex-based, done when the whole route tree was renamed) accidentally also mangled the *inner* `browse/[type]` route segment (`/home/music/browse/albums` became `/home/music/home/albums`). Fixed across 7 files. If you ever see a link containing `/home/<anything>/home/`, that's this bug recurring somewhere I missed.

## Bugs fixed in the following session

5. **Intermittent 500 on `/api/jellyfin/music/artists`** — two causes. The route queried artists via `/Users/{id}/Items?IncludeItemTypes=MusicArtist`; artists live behind Jellyfin's dedicated `/Artists` controller and the generic path is unreliable. And the catch block had no `JellyfinError` branch, so *any* upstream failure (including a flaky tunnel) collapsed into an indistinguishable generic 500. Fixed via `getArtists()` + the shared `jellyfinErrorResponse` mapper. Verified 20 consecutive 200s.
6. **Missing home hero and missing "Latest in Movies" row** — the row was built from Jellyfin's `/Items/Latest`, which **excludes already-played items**. On a two-movie library that the user had attempted to play, it returned zero, and `Row` renders `null` when it has no children — so both the row *and* the hero (which derives from the same data) vanished. Fixed by using `getItems` sorted by `DateCreated Descending`. `getLatestItems` was removed entirely; don't reintroduce it without accounting for this semantic.
7. **Image fallbacks silently not firing** — an `<img>` in server-rendered markup often fails *before* React hydrates and attaches `onError`, so the handler never runs and the browser's broken-image icon stays on screen. `src/lib/hooks/useImageWithFallbacks.ts` re-checks the element after mount (`complete && naturalWidth === 0`) and takes an ordered list of sources. Adopted in `MediaCard`, `FeaturedMediaHero`, `ChannelLogo`; the music components still hand-roll the old broken pattern.

## Bugs fixed building the real Games library

8. **A `GAMES_LIBRARY_PATH` platform folder that's actually an NTFS junction/symlink was silently invisible** — verified live against the user's real PS2 folder (a junction pointing at their existing PCSX2 ROM collection). `fs.Dirent.isDirectory()` reports `false` and `isSymbolicLink()` reports `true` for a junction, since Dirent reflects the raw reparse-point type without following it — so a naive `entries.filter(e => e.isDirectory())` silently drops any platform (or game folder) that's actually a symlink/junction, with no error at all. This matters a lot here specifically because pointing a platform folder at an existing collection elsewhere on disk via a symlink/junction is a completely normal, expected way to set this up — not an edge case. Fixed by `resolveEntryKind()` in `src/lib/games/scanner.ts`, which falls back to `stat()` (which *does* follow symlinks/junctions) whenever `Dirent` reports something as a symlink. If you add any other filesystem-scanning code, use this same pattern — `Dirent.isDirectory()`/`isFile()` alone are not sufficient.
9. Also discovered while building this: `src/lib/games/scanner.ts` supports **two layouts** under `GAMES_LIBRARY_PATH/<Platform>/`, not just the folder-per-game one originally planned — a single file directly in the platform folder (title from filename, no cover/game.json support) is also a valid game, since that's how real emulator ROM collections (PCSX2, RetroArch, etc.) are actually organized in practice. Don't "simplify" this back down to folder-only without checking whether real libraries still need the flat-file case.

## Known build warning (Games)

`npm run build` prints a Turbopack "Encountered unexpected file in NFT list" warning tracing through `src/lib/games/scanner.ts` — see the "Production-readiness additions" section above for the full explanation. Not fixed; documented as a deliberate, low-priority tradeoff (standalone Docker image includes more of the project than strictly necessary, but nothing is functionally broken).

## Error handling: `lib/jellyfin/routeErrors.ts`

Every Jellyfin route handler funnels its catch block through `jellyfinErrorResponse(scope, error)`. It logs the upstream detail server-side via `lib/logger.ts` and returns a deliberately generic message: unreachable → 502, rejected session → 401, missing → 404, other upstream failure → 502, genuine app bug → 500. **Jellyfin error bodies can contain server paths and internal state, so they are never returned to the browser.** `client.ts`'s `throwIfNotOk` reads the upstream body (capped at 500 chars) so failures are diagnosable in logs.

## Live TV notes

Channels come from `getLiveTvChannels()` → `/LiveTv/Channels`. Two things to know:

- **Regional filtering is a server-side concern, not an app one.** Jellyfin exposes no country/region/genre field on channels — names are the only signal. The user originally had an `iptv-org/languages/eng.m3u` tuner (every English channel worldwide, 3163 of them) alongside `subdivisions/us-tx.m3u` and `cities/usaus.m3u`. Removing the global tuner in **Dashboard → Live TV → Tuner Devices** dropped it to 33. Don't try to filter this in the frontend.
- Overlapping playlists import the same channel more than once, so `dedupeChannelsByName` in `lib/jellyfin/liveTvMappers.ts` collapses them (33 → 28). The same mapper strips M3U name noise (`(1080p)` resolution suffixes) and lifts bracketed caveats (`[Geo-blocked]`, `[Not 24/7]`) into a separate `note` field.

## Suggested next priorities (not a hard ranking, just my read)

1. A real Docker build/run pass — the `Dockerfile`/`docker-compose.yml` are written and the `standalone` output has been verified to build, but no environment with a Docker daemon has actually run `docker build`/`docker run` against them yet. Do that before trusting them for a real deploy.
2. Deciding on the Next.js/postcss/sharp `npm audit` findings — see "Production-readiness additions" above. Needs a deliberate upgrade + re-verification pass, not a reflexive `--force`.
3. A unified Continue Watching/Continue Listening row across the whole app (today it only works per-item via Jellyfin's own resume tracking, not as a single cross-app row).
4. Broaden test coverage past the current unit-test start — no component or integration/E2E tests exist yet.
5. Convert any remaining music components still hand-rolling image fallbacks to `useImageWithFallbacks` (see bug 7) — most were migrated, worth a final sweep.
6. A deliberate mobile/responsive pass specifically on Watch Together, Listen Together, and the new global mini player — the newest, least mobile-tested surfaces. One real breakpoint bug was already found and fixed in the Music volume control this way.
7. No `error.tsx`/`loading.tsx` boundaries exist across most routes — not urgent, but a real gap if a route throws.

## Things NOT to do

- Don't build real ROM/emulation for the Games tab — copyright/legal issue, already discussed and settled with the user this session.
- Don't add public self-signup — removed intentionally; accounts are created by the user directly in Jellyfin's admin dashboard. There's a "Request one on the VRS Discord" link on `/signin` instead.
- Don't reintroduce `/browse` anywhere in routing — the whole app was deliberately renamed to `/home`.
- Don't run `npm audit fix --force` casually — it bumps Next.js past the pinned version this whole app was built and researched against. Treat it as its own task.
- Don't try to do real session validation inside `src/proxy.ts` — it's a stateless cookie-presence check on purpose. Real validation belongs in `getSession()`/`requireSession()`, per Next's own guidance against relying on shared in-memory state inside proxy.
