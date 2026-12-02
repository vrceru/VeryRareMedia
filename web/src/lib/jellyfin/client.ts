// Server-only module: reads process.env.JELLYFIN_URL and must never be imported
// from a "use client" component. Only import from Route Handlers / Server Components.

const CLIENT_NAME = "VeryRare Media";
const CLIENT_VERSION = "1.0.0";
const DEVICE_NAME = "VeryRare Media Web";
const DEVICE_ID = "veryrare-media-web";

export interface JellyfinUser {
  Id: string;
  Name: string;
  ServerId: string;
  Policy?: { IsAdministrator?: boolean };
}

export interface JellyfinAuthResult {
  User: JellyfinUser;
  AccessToken: string;
  ServerId: string;
}

export class JellyfinError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export class JellyfinUnreachableError extends Error {}

const REQUEST_TIMEOUT_MS = 8000;

async function jellyfinFetch(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${getBaseUrl()}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new JellyfinUnreachableError("Could not reach the Jellyfin server");
  }
}

// Jellyfin puts the actual reason for a failure in the response body. Without
// reading it here every upstream failure looks identical in our logs.
async function throwIfNotOk(response: Response, context: string): Promise<void> {
  if (response.ok) return;
  const body = await response.text().catch(() => "");
  const detail = body.slice(0, 500).trim();
  throw new JellyfinError(
    detail ? `${context} (${response.status}): ${detail}` : `${context} (${response.status})`,
    response.status
  );
}

function getBaseUrl(): string {
  const url = process.env.JELLYFIN_URL;
  if (!url) {
    throw new Error("JELLYFIN_URL is not configured");
  }
  return url.replace(/\/+$/, "");
}

function authorizationHeader(token?: string): string {
  const base = `MediaBrowser Client="${CLIENT_NAME}", Device="${DEVICE_NAME}", DeviceId="${DEVICE_ID}", Version="${CLIENT_VERSION}"`;
  return token ? `${base}, Token="${token}"` : base;
}

export async function authenticateByName(
  username: string,
  password: string
): Promise<JellyfinAuthResult> {
  const response = await jellyfinFetch("/Users/AuthenticateByName", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Emby-Authorization": authorizationHeader(),
    },
    body: JSON.stringify({ Username: username, Pw: password }),
  });

  if (response.status === 401 || response.status === 403) {
    throw new JellyfinError("Invalid username or password", response.status);
  }

  if (!response.ok) {
    throw new JellyfinError("The media server returned an unexpected error", response.status);
  }

  return (await response.json()) as JellyfinAuthResult;
}

export async function getUser(userId: string, accessToken: string): Promise<JellyfinUser> {
  const response = await jellyfinFetch(`/Users/${userId}`, {
    headers: {
      "X-Emby-Authorization": authorizationHeader(accessToken),
    },
  });

  await throwIfNotOk(response, "Failed to load user");

  return (await response.json()) as JellyfinUser;
}

// Jellyfin verifies CurrentPw itself and rejects the request with 401/403 if
// it's wrong — no separate check needed on this side.
export async function changePassword(
  userId: string,
  accessToken: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const response = await jellyfinFetch(`/Users/${userId}/Password`, {
    method: "POST",
    headers: {
      ...authHeaders(accessToken),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ CurrentPw: currentPassword, NewPw: newPassword }),
  });

  await throwIfNotOk(response, "Failed to change password");
}

export async function endSession(accessToken: string): Promise<void> {
  await jellyfinFetch("/Sessions/Logout", {
    method: "POST",
    headers: {
      "X-Emby-Authorization": authorizationHeader(accessToken),
    },
  }).catch(() => {
    // best-effort — local session is destroyed regardless
  });
}

// ---------------------------------------------------------------------------
// Libraries + items
// ---------------------------------------------------------------------------

export interface JellyfinLibraryView {
  Id: string;
  Name: string;
  CollectionType?: string;
}

export interface JellyfinPerson {
  Name: string;
  Type: string;
}

export interface JellyfinUserData {
  PlaybackPositionTicks?: number;
  PlayedPercentage?: number;
  Played?: boolean;
  IsFavorite?: boolean;
}

export interface JellyfinChapter {
  StartPositionTicks: number;
  Name?: string;
}

export interface JellyfinTrickplayInfo {
  Width: number;
  Height: number;
  TileWidth: number;
  TileHeight: number;
  ThumbnailCount: number;
  Interval: number;
}

export interface JellyfinItem {
  Id: string;
  Name: string;
  Type: string;
  MediaType?: string;
  ProductionYear?: number;
  Overview?: string;
  Genres?: string[];
  GenreItems?: { Name: string; Id: string }[];
  People?: JellyfinPerson[];
  Studios?: { Name: string }[];
  Tags?: string[];
  CommunityRating?: number;
  Chapters?: JellyfinChapter[];
  /** Keyed by MediaSourceId, then by generated width (as a string). */
  Trickplay?: Record<string, Record<string, JellyfinTrickplayInfo>>;
  // Jellyfin's Rotten Tomatoes field. Populated only when a metadata provider
  // matched the item — a library the server never scraped leaves it undefined.
  CriticRating?: number;
  OfficialRating?: string;
  RunTimeTicks?: number;
  SeriesId?: string;
  SeriesName?: string;
  SeasonName?: string;
  ParentId?: string;
  IndexNumber?: number;
  ParentIndexNumber?: number;
  AlbumArtist?: string;
  Artists?: string[];
  Album?: string;
  AlbumId?: string;
  // Series only: number of seasons / total episodes below this item.
  ChildCount?: number;
  RecursiveItemCount?: number;
  UserData?: JellyfinUserData;
  ImageTags?: { Primary?: string; Thumb?: string };
  ParentThumbItemId?: string;
  SeriesPrimaryImageTag?: string;
}

interface JellyfinItemsResult {
  Items: JellyfinItem[];
  TotalRecordCount: number;
}

function authHeaders(token: string): HeadersInit {
  return { "X-Emby-Authorization": authorizationHeader(token) };
}

// Jellyfin omits most metadata unless it is asked for by name. UserData (watch
// progress) is the exception — it always comes back on user-scoped endpoints.
const ITEM_FIELDS = [
  "Overview",
  "Genres",
  "GenreItems",
  "People",
  "Studios",
  "Tags",
  "CommunityRating",
  "CriticRating",
  "OfficialRating",
  "ChildCount",
  "RecursiveItemCount",
].join(",");

export async function getUserViews(
  userId: string,
  accessToken: string
): Promise<JellyfinLibraryView[]> {
  const response = await jellyfinFetch(`/Users/${userId}/Views`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load libraries");

  const data = (await response.json()) as { Items: JellyfinLibraryView[] };
  return data.Items;
}

export interface JellyfinSystemInfo {
  ServerName: string;
  Version: string;
  OperatingSystem?: string;
  Id: string;
}

// Both endpoints below require the caller's token to belong to a Jellyfin
// administrator — Jellyfin itself returns 401/403 otherwise, so there's no
// separate admin check needed on this side beyond gating the page.
export async function getSystemInfo(accessToken: string): Promise<JellyfinSystemInfo> {
  const response = await jellyfinFetch("/System/Info", {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load server info");

  return (await response.json()) as JellyfinSystemInfo;
}

export interface JellyfinUserSummary {
  Id: string;
  Name: string;
  LastActivityDate?: string;
  Policy?: { IsAdministrator?: boolean; IsDisabled?: boolean };
}

export async function getAllUsers(accessToken: string): Promise<JellyfinUserSummary[]> {
  const response = await jellyfinFetch("/Users", {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load users");

  return (await response.json()) as JellyfinUserSummary[];
}

export async function createPlaylist(
  userId: string,
  accessToken: string,
  name: string
): Promise<string> {
  const response = await jellyfinFetch("/Playlists", {
    method: "POST",
    headers: {
      ...authHeaders(accessToken),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ Name: name, UserId: userId, MediaType: "Audio" }),
  });

  await throwIfNotOk(response, "Failed to create playlist");

  const data = (await response.json()) as { Id: string };
  return data.Id;
}

export async function getMusicLibrary(
  userId: string,
  accessToken: string
): Promise<JellyfinLibraryView | undefined> {
  const views = await getUserViews(userId, accessToken);
  return views.find((view) => view.CollectionType === "music");
}

export interface GetItemsParams {
  parentId?: string;
  includeItemTypes?: string;
  years?: string;
  searchTerm?: string;
  artistIds?: string;
  genreIds?: string;
  /** Jellyfin's Filters query param, e.g. "IsPlayed" for watch/listen history. */
  filters?: string;
  limit?: number;
  startIndex?: number;
  sortBy?: string;
  sortOrder?: "Ascending" | "Descending";
}

export async function getItems(
  userId: string,
  accessToken: string,
  params: GetItemsParams = {}
): Promise<{ items: JellyfinItem[]; totalCount: number }> {
  const search = new URLSearchParams();
  if (params.parentId) search.set("ParentId", params.parentId);
  if (params.includeItemTypes) search.set("IncludeItemTypes", params.includeItemTypes);
  if (params.searchTerm) search.set("SearchTerm", params.searchTerm);
  if (params.years) search.set("Years", params.years);
  if (params.artistIds) search.set("ArtistIds", params.artistIds);
  if (params.genreIds) search.set("GenreIds", params.genreIds);
  if (params.filters) search.set("Filters", params.filters);
  search.set("Recursive", "true");
  search.set("Limit", String(params.limit ?? 50));
  if (params.startIndex) search.set("StartIndex", String(params.startIndex));
  search.set("SortBy", params.sortBy ?? "SortName");
  search.set("SortOrder", params.sortOrder ?? "Ascending");
  search.set("Fields", ITEM_FIELDS);

  const response = await jellyfinFetch(`/Users/${userId}/Items?${search.toString()}`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load items");

  const data = (await response.json()) as JellyfinItemsResult;
  return { items: data.Items, totalCount: data.TotalRecordCount };
}

// Artists live behind their own controller in Jellyfin. Querying them through
// /Users/{id}/Items with IncludeItemTypes=MusicArtist is unreliable and returns
// intermittent 500s from the server.
export async function getArtists(
  userId: string,
  accessToken: string,
  params: { parentId?: string; genreIds?: string; filters?: string; limit?: number; startIndex?: number; searchTerm?: string; sortOrder?: "Ascending" | "Descending" } = {}
): Promise<{ items: JellyfinItem[]; totalCount: number }> {
  const search = new URLSearchParams({ userId });
  if (params.parentId) search.set("ParentId", params.parentId);
  if (params.genreIds) search.set("GenreIds", params.genreIds);
  if (params.filters) search.set("Filters", params.filters);
  search.set("Limit", String(params.limit ?? 40));
  if (params.startIndex) search.set("StartIndex", String(params.startIndex));
  if (params.searchTerm) search.set("SearchTerm", params.searchTerm);
  search.set("SortBy", "SortName");
  search.set("SortOrder", params.sortOrder ?? "Ascending");
  search.set("Fields", "Overview,Genres");

  const response = await jellyfinFetch(`/Artists?${search.toString()}`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load artists");

  const data = (await response.json()) as JellyfinItemsResult;
  return { items: data.Items, totalCount: data.TotalRecordCount };
}

// Genres live behind their own controller too, scoped to a library via
// ParentId so a movie genre ("Action") doesn't show up on the Music tab.
export async function getGenres(
  userId: string,
  accessToken: string,
  parentId: string,
  page: Pick<GetItemsParams, "limit" | "startIndex" | "searchTerm" | "sortOrder"> = {}
): Promise<{ items: JellyfinItem[]; totalCount: number }> {
  const search = new URLSearchParams({ userId, ParentId: parentId, Limit: String(page.limit ?? 20) });
  if (page.startIndex) search.set("StartIndex", String(page.startIndex));
  if (page.searchTerm) search.set("SearchTerm", page.searchTerm);
  search.set("SortBy", "SortName");
  search.set("SortOrder", page.sortOrder ?? "Ascending");

  const response = await jellyfinFetch(`/Genres?${search.toString()}`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load genres");

  const data = (await response.json()) as JellyfinItemsResult;
  return { items: data.Items, totalCount: data.TotalRecordCount };
}

export async function getItem(
  userId: string,
  accessToken: string,
  itemId: string
): Promise<JellyfinItem> {
  // Chapters/Trickplay aren't included by default — needed for skip-intro
  // detection and the scrub-preview thumbnails, respectively.
  const response = await jellyfinFetch(`/Users/${userId}/Items/${itemId}?Fields=Chapters,Trickplay`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load item");

  return (await response.json()) as JellyfinItem;
}

export async function getSeasons(
  userId: string,
  accessToken: string,
  seriesId: string
): Promise<JellyfinItem[]> {
  const response = await jellyfinFetch(`/Shows/${seriesId}/Seasons?userId=${userId}`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load seasons");

  const data = (await response.json()) as JellyfinItemsResult;
  return data.Items;
}

export async function getEpisodes(
  userId: string,
  accessToken: string,
  seriesId: string,
  seasonId: string
): Promise<JellyfinItem[]> {
  const response = await jellyfinFetch(
    `/Shows/${seriesId}/Episodes?userId=${userId}&seasonId=${seasonId}`,
    { headers: authHeaders(accessToken) }
  );

  await throwIfNotOk(response, "Failed to load episodes");

  const data = (await response.json()) as JellyfinItemsResult;
  return data.Items;
}

// Local trailer files Jellyfin found alongside the main video — distinct from
// a remote/YouTube trailer URL, which Jellyfin exposes separately and this
// app doesn't play inline. Most libraries have none, which is a normal,
// honest empty result, not an error.
export async function getLocalTrailers(
  userId: string,
  accessToken: string,
  itemId: string
): Promise<JellyfinItem[]> {
  const response = await jellyfinFetch(`/Users/${userId}/Items/${itemId}/LocalTrailers`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load trailers");

  return (await response.json()) as JellyfinItem[];
}

// ---------------------------------------------------------------------------
// In-progress + recently added
// ---------------------------------------------------------------------------

// Everything the user started but did not finish, newest first. Jellyfin scopes
// this by media type, so video ("Continue Watching") and audio ("Continue
// Listening") are two separate calls against the same endpoint.
export async function getResumeItems(
  userId: string,
  accessToken: string,
  mediaTypes: "Video" | "Audio",
  limit = 16
): Promise<JellyfinItem[]> {
  const search = new URLSearchParams();
  search.set("MediaTypes", mediaTypes);
  search.set("Limit", String(limit));
  search.set("Recursive", "true");
  search.set("Fields", ITEM_FIELDS);
  search.set("EnableImageTypes", "Primary,Backdrop,Thumb");

  const response = await jellyfinFetch(
    `/Users/${userId}/Items/Resume?${search.toString()}`,
    { headers: authHeaders(accessToken) }
  );

  await throwIfNotOk(response, "Failed to load in-progress items");

  const data = (await response.json()) as JellyfinItemsResult;
  return data.Items;
}

export async function getFavoriteItems(
  userId: string,
  accessToken: string,
  includeItemTypes = "Movie,Series"
): Promise<JellyfinItem[]> {
  const search = new URLSearchParams();
  search.set("Filters", "IsFavorite");
  search.set("IncludeItemTypes", includeItemTypes);
  search.set("Recursive", "true");
  search.set("Fields", ITEM_FIELDS);
  search.set("EnableImageTypes", "Primary,Backdrop,Thumb");

  const response = await jellyfinFetch(`/Users/${userId}/Items?${search.toString()}`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load favorite items");

  const data = (await response.json()) as JellyfinItemsResult;
  return data.Items;
}

export async function setFavorite(
  userId: string,
  accessToken: string,
  itemId: string,
  isFavorite: boolean
): Promise<void> {
  const response = await jellyfinFetch(`/Users/${userId}/FavoriteItems/${itemId}`, {
    method: isFavorite ? "POST" : "DELETE",
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to update favorite");
}

// The most recently added episodes across every TV library. Deliberately not
// /Items/Latest: that endpoint hides anything already played, which empties the
// row as soon as you watch something.
export async function getLatestEpisodes(
  userId: string,
  accessToken: string,
  limit = 16
): Promise<JellyfinItem[]> {
  const search = new URLSearchParams();
  search.set("IncludeItemTypes", "Episode");
  search.set("Recursive", "true");
  search.set("Limit", String(limit));
  search.set("SortBy", "DateCreated");
  search.set("SortOrder", "Descending");
  search.set("Fields", ITEM_FIELDS);
  search.set("EnableImageTypes", "Primary,Thumb");

  const response = await jellyfinFetch(`/Users/${userId}/Items?${search.toString()}`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load latest episodes");

  const data = (await response.json()) as JellyfinItemsResult;
  return data.Items;
}

// ---------------------------------------------------------------------------
// Playback
// ---------------------------------------------------------------------------

export interface JellyfinMediaStream {
  Index: number;
  Type: string; // "Audio" | "Video" | "Subtitle"
  Language?: string;
  DisplayTitle?: string;
  Codec?: string;
  IsDefault?: boolean;
  IsExternal?: boolean;
  /** Present on some external subtitle streams — Jellyfin's own authoritative URL for that stream. */
  DeliveryUrl?: string;
}

export interface JellyfinMediaSource {
  Id: string;
  SupportsDirectStream?: boolean;
  SupportsTranscoding?: boolean;
  TranscodingUrl?: string;
  Container?: string;
  /** Set for remote sources (e.g. an IPTV channel piped from an external CDN) — Path is already a directly playable URL, not a local file to proxy. */
  IsRemote?: boolean;
  Path?: string;
  /** Present when AutoOpenLiveStream opened a tuner/live source; must be closed when playback ends. */
  LiveStreamId?: string;
  MediaStreams?: JellyfinMediaStream[];
  DefaultAudioStreamIndex?: number;
}

interface JellyfinPlaybackInfo {
  MediaSources: JellyfinMediaSource[];
  PlaySessionId?: string;
}

// Without a DeviceProfile, Jellyfin has no idea a plain <video> element can't
// decode AC3/DTS/TrueHD audio or demux a raw MKV container, and will happily
// offer those up as "direct play" — the browser then either plays picture
// with no sound (unsupported audio track) or fails to open the file at all
// (unsupported container). Everything listed here is something every major
// browser's <video> element can actually decode natively; anything else
// Jellyfin should transcode down to the HLS/h264/aac profile below, which
// useJellyfinPlayer already knows how to play via hls.js.
const DEVICE_PROFILE = {
  MaxStreamingBitrate: 120_000_000,
  DirectPlayProfiles: [
    {
      Type: "Video",
      Container: "mp4,m4v,webm",
      VideoCodec: "h264,vp8,vp9,av1",
      AudioCodec: "aac,mp3,opus,vorbis,flac",
    },
    { Type: "Audio", Container: "mp3" },
    { Type: "Audio", Container: "aac,m4a" },
    { Type: "Audio", Container: "flac" },
    { Type: "Audio", Container: "ogg", AudioCodec: "opus,vorbis" },
  ],
  TranscodingProfiles: [
    {
      Type: "Video",
      Container: "ts",
      Protocol: "hls",
      Context: "Streaming",
      VideoCodec: "h264",
      AudioCodec: "aac",
      MaxAudioChannels: "2",
    },
    {
      Type: "Audio",
      Container: "mp3",
      Protocol: "http",
      Context: "Streaming",
      AudioCodec: "mp3",
    },
  ],
  SubtitleProfiles: [
    { Format: "vtt", Method: "External" },
    { Format: "srt", Method: "External" },
  ],
};

// Asks Jellyfin how this item can actually be played. The reply either points
// at an HLS transcode (TranscodingUrl) or says the file can be streamed as-is;
// the caller turns whichever it is into a proxied URL. An explicit
// audioStreamIndex re-negotiates around a specific audio track (switching
// dub/language may require a different transcode); subtitles don't need
// this since they're delivered as independent external files.
export async function getPlaybackInfo(
  userId: string,
  accessToken: string,
  itemId: string,
  options: { audioStreamIndex?: number } = {}
): Promise<JellyfinPlaybackInfo> {
  const response = await jellyfinFetch(`/Items/${itemId}/PlaybackInfo?userId=${userId}`, {
    method: "POST",
    headers: {
      ...authHeaders(accessToken),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      UserId: userId,
      MaxStreamingBitrate: 120_000_000,
      AutoOpenLiveStream: true,
      EnableDirectPlay: true,
      EnableDirectStream: true,
      EnableTranscoding: true,
      AllowVideoStreamCopy: true,
      AllowAudioStreamCopy: true,
      DeviceProfile: DEVICE_PROFILE,
      ...(options.audioStreamIndex !== undefined ? { AudioStreamIndex: options.audioStreamIndex } : {}),
    }),
  });

  await throwIfNotOk(response, "Failed to negotiate playback");

  return (await response.json()) as JellyfinPlaybackInfo;
}

export type PlaybackEvent = "start" | "progress" | "stop";

const PLAYBACK_EVENT_PATHS: Record<PlaybackEvent, string> = {
  start: "/Sessions/Playing",
  progress: "/Sessions/Playing/Progress",
  stop: "/Sessions/Playing/Stopped",
};

// Without these reports Jellyfin never records a resume position, so the
// Continue Watching row stays permanently empty no matter how much is watched.
export async function reportPlayback(
  accessToken: string,
  event: PlaybackEvent,
  itemId: string,
  positionTicks: number,
  isPaused = false
): Promise<void> {
  const response = await jellyfinFetch(PLAYBACK_EVENT_PATHS[event], {
    method: "POST",
    headers: {
      ...authHeaders(accessToken),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ItemId: itemId,
      PositionTicks: positionTicks,
      IsPaused: isPaused,
      PlayMethod: "Transcode",
    }),
  });

  await throwIfNotOk(response, "Failed to report playback progress");
}

// Releases a tuner/live source opened by AutoOpenLiveStream. Leaving this
// unclosed holds the tuner slot until Jellyfin times it out on its own.
export async function closeLiveStream(accessToken: string, liveStreamId: string): Promise<void> {
  const response = await jellyfinFetch("/LiveStreams/Close", {
    method: "POST",
    headers: {
      ...authHeaders(accessToken),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ LiveStreamId: liveStreamId }),
  });

  await throwIfNotOk(response, "Failed to close live stream");
}

// Forwards an arbitrary streaming path (HLS playlists, media segments, direct
// files) to Jellyfin with the session's token attached. Keeps the token
// server-side while still letting a plain <video> element pull the stream.
export async function fetchStream(
  path: string,
  accessToken: string,
  range?: string | null
): Promise<Response> {
  const headers: Record<string, string> = {
    "X-Emby-Authorization": authorizationHeader(accessToken),
  };
  if (range) headers.Range = range;

  // Media transfers are far slower than metadata calls, so they must not
  // inherit jellyfinFetch's 8s abort.
  try {
    return await fetch(`${getBaseUrl()}${path}`, { headers, cache: "no-store" });
  } catch {
    throw new JellyfinUnreachableError("Could not reach the Jellyfin server");
  }
}

// ---------------------------------------------------------------------------
// Live TV
// ---------------------------------------------------------------------------

export async function getLiveTvChannels(
  userId: string,
  accessToken: string,
  limit = 500
): Promise<JellyfinItem[]> {
  const search = new URLSearchParams({ userId });
  search.set("Limit", String(limit));
  search.set("SortBy", "SortName");
  search.set("SortOrder", "Ascending");
  search.set("EnableImages", "true");

  const response = await jellyfinFetch(`/LiveTv/Channels?${search.toString()}`, {
    headers: authHeaders(accessToken),
  });

  await throwIfNotOk(response, "Failed to load live TV channels");

  const data = (await response.json()) as JellyfinItemsResult;
  return data.Items;
}

export type JellyfinImageType = "Primary" | "Backdrop" | "Thumb";

export async function fetchImage(
  itemId: string,
  type: JellyfinImageType,
  accessToken: string
): Promise<Response> {
  return jellyfinFetch(`/Items/${itemId}/Images/${type}`, {
    headers: authHeaders(accessToken),
  });
}

export async function getLibraryLyrics(itemId: string, accessToken: string) {
  const response = await jellyfinFetch(`/Audio/${encodeURIComponent(itemId)}/Lyrics`, {
    headers: { "X-Emby-Authorization": authorizationHeader(accessToken) },
  });
  if (response.status === 404) return null;
  await throwIfNotOk(response, "Library lyrics lookup failed");
  const data = await response.json() as {
    Metadata?: { IsSynced?: boolean };
    Lyrics?: { Start?: number; Text?: string }[];
  };
  const lines = data.Lyrics?.filter(line => line.Text?.trim());
  if (!lines?.length) return null;
  const synced = data.Metadata?.IsSynced === true && lines.every(line => Number.isFinite(line.Start));
  return {
    synced: lines.map(line => ({ time: (line.Start ?? 0) / 10_000_000, text: line.Text!.trim() })),
    precision: synced ? "synced" : "estimated",
  };
}
