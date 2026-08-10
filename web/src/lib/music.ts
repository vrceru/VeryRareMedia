export interface Genre {
  id: string;
  name: string;
  description: string;
}

export interface Artist {
  id: string;
  name: string;
  bio: string;
  genreIds: string[];
  formedYear: number;
  monthlyListeners: number;
  verified: boolean;
}

export interface Track {
  id: string;
  title: string;
  trackNumber: number;
  duration: string;
  albumId: string;
  artistId: string;
}

export type AlbumType = "Album" | "EP" | "Single";

export interface Album {
  id: string;
  title: string;
  artistId: string;
  type: AlbumType;
  releaseYear: number;
  releaseDate: string;
  genreIds: string[];
  trackIds: string[];
  badge?: "New" | "Trending";
  composer?: string;
}

export interface MusicCollection {
  id: string;
  title: string;
  description: string;
  playlistIds: string[];
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  curatedBy: string;
  trackIds: string[];
}

function hashId(id: string): number {
  return [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

// ---------------------------------------------------------------------------
// Genres
// ---------------------------------------------------------------------------

const GENRE_INFO: { name: string; description: string }[] = [
  { name: "Hip-Hop", description: "Beats, bars, and bravado." },
  { name: "Rap", description: "Rhythm-forward wordplay, unfiltered." },
  { name: "Rock", description: "Guitars turned up, attitude included." },
  { name: "Pop", description: "Hooks built to get stuck in your head." },
  { name: "Country", description: "Backroads, heartbreak, and honesty." },
  { name: "Jazz", description: "Improvised, unhurried, endlessly cool." },
  { name: "Blues", description: "The feeling, distilled into twelve bars." },
  { name: "Classical", description: "Orchestral tradition, timeless form." },
  { name: "R&B", description: "Smooth grooves and soulful vocals." },
  { name: "Soul", description: "Voices that mean every word." },
  { name: "Electronic", description: "Synths, sequencers, and forward motion." },
  { name: "Dance", description: "Built for the floor." },
  { name: "House", description: "Four-on-the-floor, all night." },
  { name: "Techno", description: "Relentless, mechanical, hypnotic." },
  { name: "Dubstep", description: "Bass that rearranges the room." },
  { name: "Metal", description: "Loud, heavy, uncompromising." },
  { name: "Punk", description: "Fast, raw, and to the point." },
  { name: "Alternative", description: "Rock that plays by its own rules." },
  { name: "Indie", description: "Independent spirit, unmistakable sound." },
  { name: "Folk", description: "Stories passed down through song." },
  { name: "Reggae", description: "Island rhythm, easy sway." },
  { name: "Gospel", description: "Voices raised in celebration." },
  { name: "Latin", description: "Rhythm that moves the whole room." },
  { name: "K-Pop", description: "Polished, powerful, and precise." },
  { name: "J-Pop", description: "Bright hooks, boundless energy." },
  { name: "Anime", description: "Openings and endings worth replaying." },
  { name: "Lo-Fi", description: "Warm, hazy, made for focus." },
  { name: "Instrumental", description: "Let the arrangement speak." },
  { name: "Movie Scores", description: "The sound behind the story." },
  { name: "Gaming", description: "Soundtracks built for the grind." },
];

export const MUSIC_GENRES: Genre[] = GENRE_INFO.map((info, index) => ({
  id: `genre-${index + 1}`,
  name: info.name,
  description: info.description,
}));

export function getGenreById(id: string): Genre | undefined {
  return MUSIC_GENRES.find((genre) => genre.id === id);
}

export function getGenreByName(name: string): Genre | undefined {
  return MUSIC_GENRES.find((genre) => genre.name === name);
}

// ---------------------------------------------------------------------------
// Artists
// ---------------------------------------------------------------------------

const ARTIST_NAMES = [
  "Kastro Reign", "Verse Nine", "Iron Static", "Neon Aria", "Dustline Riders",
  "Blue Hour Quartet", "Copper Moon", "The Obsidian Philharmonic", "Velvet Hours",
  "Ember Soul Collective", "Circuit Bloom", "Pulse Theory", "Warehouse Static",
  "Machine Garden", "Bass Fracture", "Ashen Throne", "Riot Static", "Faded Signal",
  "Paper Kite", "Willow & Static", "Golden Tide", "Rising Chorus", "Fuego Nocturno",
  "Starlight Six", "Neon Sakura", "Echo Requiem", "Low Light Radio", "The Quiet Room",
  "Obsidian Score Ensemble", "Rift Runner Sound",
];

const BIO_TEMPLATES = [
  "{name} blends {genre} with a sound all their own, drawing devoted listeners since {year}.",
  "Since {year}, {name} has been reshaping what {genre} can sound like.",
  "{name} built a following the hard way — relentless touring, a distinct take on {genre}, and songs that stick.",
];

function bioFor(name: string, genre: string, year: number, seed: number): string {
  const template = BIO_TEMPLATES[seed % BIO_TEMPLATES.length];
  return template
    .replace("{name}", name)
    .replace("{genre}", genre)
    .replace("{year}", String(year));
}

export const MOCK_ARTISTS: Artist[] = ARTIST_NAMES.map((name, index) => {
  const genre = MUSIC_GENRES[index % MUSIC_GENRES.length];
  const secondaryGenre = MUSIC_GENRES[(index + 7) % MUSIC_GENRES.length];
  const seed = hashId(name) + index;
  const formedYear = 1998 + (seed % 26);

  return {
    id: `artist-${index + 1}`,
    name,
    bio: bioFor(name, genre.name, formedYear, seed),
    genreIds: [genre.id, secondaryGenre.id],
    formedYear,
    monthlyListeners: 8_000 + (seed * 4127) % 4_800_000,
    verified: seed % 3 !== 0,
  };
});

export function getArtistById(id: string): Artist | undefined {
  return MOCK_ARTISTS.find((artist) => artist.id === id);
}

export function getSimilarArtists(artist: Artist, count = 6): Artist[] {
  return MOCK_ARTISTS.filter(
    (candidate) =>
      candidate.id !== artist.id &&
      candidate.genreIds.some((id) => artist.genreIds.includes(id))
  ).slice(0, count);
}

export function formatListeners(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1)}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(0)}K`;
  }
  return String(count);
}

// ---------------------------------------------------------------------------
// Tracks + Albums
// ---------------------------------------------------------------------------

const ALBUM_TITLE_WORDS = [
  "Afterglow", "Static Bloom", "Low Tide", "Neon Hours", "Paper Moon", "Wildfire",
  "Halcyon", "Undone", "Reverie", "Monsoon", "Solace", "Embers", "Velvet Noise",
  "Faded Blue", "Nightshade", "Glasswing", "Amber Road", "Windless", "Hourglass",
  "Daylight", "Palisade", "Marrow", "Tidewater", "Cascade",
];

const TRACK_TITLE_WORDS = [
  "Interlude", "Horizon Line", "Static Heart", "Slow Burn", "Empty Rooms",
  "Firelight", "Undertow", "Glass Bones", "Paper Thin", "Night Drive",
  "Hollow Bloom", "Wildflower", "Ashes & Gold", "Quiet Storm", "Neon Rain",
  "Velvet Sky", "Broken Compass", "Afterthought", "Solar Flare", "Winter Static",
  "Echo Chamber", "Golden Hour", "Midnight Radio", "Falling Slowly",
];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function durationFor(seed: number): string {
  const minutes = 2 + (seed % 3);
  const seconds = (seed * 7) % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function albumTypeFor(seed: number): AlbumType {
  const roll = seed % 4;
  if (roll === 0) return "Single";
  if (roll === 1) return "EP";
  return "Album";
}

function trackCountFor(type: AlbumType, seed: number): number {
  if (type === "Single") return 1;
  if (type === "EP") return 3 + (seed % 3);
  return 8 + (seed % 7);
}

const COMPOSER_NAMES = [
  "Elena Kastellan", "Mikhail Voss", "Adrienne Okafor", "Julian Marchetti", "Noor Whitlock",
];

function composerFor(seed: number): string {
  return COMPOSER_NAMES[seed % COMPOSER_NAMES.length];
}

const MOOD_POOL = ["Chill", "Energetic", "Happy", "Melancholy", "Focus", "Party", "Romantic", "Dark"];

export function getMoodForAlbum(album: Album): string {
  return MOOD_POOL[hashId(album.id) % MOOD_POOL.length];
}

export function getMoods(): string[] {
  return MOOD_POOL;
}

interface GeneratedDiscography {
  albums: Album[];
  tracks: Track[];
}

function generateDiscography(): GeneratedDiscography {
  const albums: Album[] = [];
  const tracks: Track[] = [];
  let albumCounter = 0;
  let trackCounter = 0;
  const classicalGenreId = getGenreByName("Classical")?.id;

  MOCK_ARTISTS.forEach((artist, artistIndex) => {
    const albumSeed = hashId(artist.id);
    const albumCount = 1 + (albumSeed % 3);

    for (let i = 0; i < albumCount; i += 1) {
      albumCounter += 1;
      const seed = albumSeed + i * 13 + artistIndex * 3;
      const type = albumTypeFor(seed);
      const releaseYear = 2018 + (seed % 8);
      const month = MONTH_NAMES[seed % MONTH_NAMES.length];
      const albumId = `album-${albumCounter}`;
      const trackCount = trackCountFor(type, seed);

      const albumTrackIds: string[] = [];
      for (let t = 0; t < trackCount; t += 1) {
        trackCounter += 1;
        const trackSeed = seed + t * 11;
        const trackId = `track-${trackCounter}`;
        albumTrackIds.push(trackId);
        tracks.push({
          id: trackId,
          title: TRACK_TITLE_WORDS[trackSeed % TRACK_TITLE_WORDS.length],
          trackNumber: t + 1,
          duration: durationFor(trackSeed),
          albumId,
          artistId: artist.id,
        });
      }

      albums.push({
        id: albumId,
        title: ALBUM_TITLE_WORDS[(seed + i) % ALBUM_TITLE_WORDS.length],
        artistId: artist.id,
        type,
        releaseYear,
        releaseDate: `${month} ${releaseYear}`,
        genreIds: artist.genreIds,
        trackIds: albumTrackIds,
        badge:
          albumCounter % 9 === 0
            ? "Trending"
            : albumCounter % 11 === 0
              ? "New"
              : undefined,
        composer:
          classicalGenreId && artist.genreIds.includes(classicalGenreId)
            ? composerFor(seed)
            : undefined,
      });
    }
  });

  return { albums, tracks };
}

const { albums: MOCK_ALBUMS_RAW, tracks: MOCK_TRACKS } = generateDiscography();

export const MOCK_ALBUMS: Album[] = MOCK_ALBUMS_RAW;
export const MOCK_TRACKS_ALL: Track[] = MOCK_TRACKS;

export function getAlbumById(id: string): Album | undefined {
  return MOCK_ALBUMS.find((album) => album.id === id);
}

export function getTrackById(id: string): Track | undefined {
  return MOCK_TRACKS_ALL.find((track) => track.id === id);
}

export function getTracksForAlbum(album: Album): Track[] {
  return album.trackIds
    .map((id) => getTrackById(id))
    .filter((track): track is Track => track !== undefined)
    .sort((a, b) => a.trackNumber - b.trackNumber);
}

export function getAlbumsForArtist(artist: Artist): Album[] {
  return MOCK_ALBUMS.filter((album) => album.artistId === artist.id);
}

export function getSimilarAlbums(album: Album, count = 6): Album[] {
  return MOCK_ALBUMS.filter(
    (candidate) =>
      candidate.id !== album.id &&
      candidate.genreIds.some((id) => album.genreIds.includes(id))
  ).slice(0, count);
}

export const FEATURED_ALBUMS: Album[] = MOCK_ALBUMS.filter(
  (album) => album.badge !== undefined
);

export const TRENDING_ALBUMS: Album[] = MOCK_ALBUMS.filter(
  (album) => album.badge === "Trending"
);

export const NEW_RELEASES: Album[] = MOCK_ALBUMS.filter(
  (album) => album.releaseYear === 2025 || album.badge === "New"
);

export const POPULAR_ALBUMS: Album[] = [...MOCK_ALBUMS]
  .sort((a, b) => {
    const artistA = getArtistById(a.artistId);
    const artistB = getArtistById(b.artistId);
    return (artistB?.monthlyListeners ?? 0) - (artistA?.monthlyListeners ?? 0);
  })
  .slice(0, 12);

export const RECENTLY_PLAYED_TRACKS: Track[] = MOCK_TRACKS_ALL.filter(
  (_, index) => index % 17 === 0
).slice(0, 12);

export const FAVORITE_ALBUMS: Album[] = MOCK_ALBUMS.filter((_, index) => index % 6 === 0);

export const DOWNLOADED_ALBUMS: Album[] = MOCK_ALBUMS.filter((_, index) => index % 8 === 3);

export function getAlbumYears(): number[] {
  return Array.from(new Set(MOCK_ALBUMS.map((album) => album.releaseYear))).sort((a, b) => b - a);
}

export function getComposers(): string[] {
  return Array.from(
    new Set(
      MOCK_ALBUMS.map((album) => album.composer).filter(
        (composer): composer is string => composer !== undefined
      )
    )
  );
}

export function getDecades(): string[] {
  const decades = new Set(
    MOCK_ALBUMS.map((album) => `${Math.floor(album.releaseYear / 10) * 10}s`)
  );
  return Array.from(decades).sort();
}

export function getAlbumsForDecade(decade: string): Album[] {
  const decadeStart = parseInt(decade, 10);
  return MOCK_ALBUMS.filter(
    (album) => album.releaseYear >= decadeStart && album.releaseYear < decadeStart + 10
  );
}

// ---------------------------------------------------------------------------
// Playlists
// ---------------------------------------------------------------------------

const PLAYLIST_INFO: { title: string; description: string; genreNames?: string[] }[] = [
  { title: "Late Night Drive", description: "For empty highways and clear heads.", genreNames: ["R&B", "Alternative", "Electronic"] },
  { title: "Morning Focus", description: "Clean starts, clear thinking.", genreNames: ["Lo-Fi", "Instrumental"] },
  { title: "Workout Surge", description: "Push through the last set.", genreNames: ["Hip-Hop", "Dubstep", "Techno"] },
  { title: "Chill Lo-Fi Beats", description: "Low tempo, high focus.", genreNames: ["Lo-Fi"] },
  { title: "Throwback Anthems", description: "The ones that never left rotation." },
  { title: "Indie Discoveries", description: "Fresh names worth knowing.", genreNames: ["Indie", "Alternative", "Folk"] },
  { title: "Bass Heavy", description: "Built for the subwoofer.", genreNames: ["Dubstep", "House", "Techno"] },
  { title: "Acoustic Mornings", description: "Unplugged and unhurried.", genreNames: ["Folk", "Country"] },
  { title: "Party Starters", description: "The first ten minutes of the night." },
  { title: "Study Sessions", description: "Background music that stays background.", genreNames: ["Instrumental", "Classical", "Lo-Fi"] },
  { title: "Heartbreak Hits", description: "Feel it all the way through.", genreNames: ["Soul", "R&B", "Blues"] },
  { title: "Sunday Soul", description: "Slow mornings, warm sound.", genreNames: ["Soul", "Gospel", "Jazz"] },
];

function buildPlaylistTrackIds(genreNames: string[] | undefined, seed: number): string[] {
  let pool = MOCK_TRACKS_ALL;

  if (genreNames && genreNames.length > 0) {
    const genreIds = genreNames
      .map((name) => getGenreByName(name)?.id)
      .filter((id): id is string => id !== undefined);

    const matchingAlbumIds = new Set(
      MOCK_ALBUMS.filter((album) =>
        album.genreIds.some((id) => genreIds.includes(id))
      ).map((album) => album.id)
    );

    const filtered = MOCK_TRACKS_ALL.filter((track) => matchingAlbumIds.has(track.albumId));
    if (filtered.length >= 8) {
      pool = filtered;
    }
  }

  const start = seed % Math.max(pool.length - 12, 1);
  return pool.slice(start, start + 12).map((track) => track.id);
}

export const MOCK_PLAYLISTS: Playlist[] = PLAYLIST_INFO.map((info, index) => {
  const seed = hashId(info.title) + index * 5;

  return {
    id: `playlist-${index + 1}`,
    title: info.title,
    description: info.description,
    curatedBy: "VeryRare Editorial",
    trackIds: buildPlaylistTrackIds(info.genreNames, seed),
  };
});

export function getPlaylistById(id: string): Playlist | undefined {
  return MOCK_PLAYLISTS.find((playlist) => playlist.id === id);
}

export function getTracksForPlaylist(playlist: Playlist): Track[] {
  return playlist.trackIds
    .map((id) => getTrackById(id))
    .filter((track): track is Track => track !== undefined);
}

export const FEATURED_PLAYLISTS: Playlist[] = MOCK_PLAYLISTS.slice(0, 8);

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

const COLLECTION_INFO: { title: string; description: string; playlistTitles: string[] }[] = [
  {
    title: "Editor's Picks",
    description: "Handpicked by the VeryRare team.",
    playlistTitles: ["Late Night Drive", "Indie Discoveries", "Sunday Soul"],
  },
  {
    title: "New Music Friday",
    description: "Fresh drops, curated weekly.",
    playlistTitles: ["Throwback Anthems", "Bass Heavy", "Party Starters"],
  },
  {
    title: "Chill Zone",
    description: "Slow it down.",
    playlistTitles: ["Chill Lo-Fi Beats", "Morning Focus", "Acoustic Mornings"],
  },
  {
    title: "Workout Collection",
    description: "Keep the pace up.",
    playlistTitles: ["Workout Surge", "Bass Heavy", "Party Starters"],
  },
  {
    title: "Heartstrings",
    description: "For the feelings you can't skip past.",
    playlistTitles: ["Heartbreak Hits", "Sunday Soul", "Acoustic Mornings"],
  },
];

export const MOCK_COLLECTIONS: MusicCollection[] = COLLECTION_INFO.map((info, index) => ({
  id: `collection-${index + 1}`,
  title: info.title,
  description: info.description,
  playlistIds: info.playlistTitles
    .map((title) => MOCK_PLAYLISTS.find((playlist) => playlist.title === title)?.id)
    .filter((id): id is string => id !== undefined),
}));

export function getPlaylistsForCollection(collection: MusicCollection): Playlist[] {
  return collection.playlistIds
    .map((id) => getPlaylistById(id))
    .filter((playlist): playlist is Playlist => playlist !== undefined);
}

// ---------------------------------------------------------------------------
// Filtering + sorting (View All / Library pages)
// ---------------------------------------------------------------------------

export type MusicSortOption = "title-asc" | "title-desc" | "newest" | "oldest";

interface MusicFilterOptions {
  query: string;
  genreId?: string | null;
  sort?: MusicSortOption;
}

export function filterAlbums(
  albums: Album[],
  { query, genreId, sort = "title-asc" }: MusicFilterOptions
): Album[] {
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = albums.filter((album) => {
    const matchesQuery =
      normalizedQuery.length === 0 ||
      album.title.toLowerCase().includes(normalizedQuery);
    const matchesGenre = !genreId || album.genreIds.includes(genreId);
    return matchesQuery && matchesGenre;
  });

  return sortItems(filtered, sort, (album) => album.title, (album) => album.releaseYear);
}

export function filterArtists(
  artists: Artist[],
  { query, genreId, sort = "title-asc" }: MusicFilterOptions
): Artist[] {
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = artists.filter((artist) => {
    const matchesQuery =
      normalizedQuery.length === 0 ||
      artist.name.toLowerCase().includes(normalizedQuery);
    const matchesGenre = !genreId || artist.genreIds.includes(genreId);
    return matchesQuery && matchesGenre;
  });

  return sortItems(filtered, sort, (artist) => artist.name, (artist) => artist.formedYear);
}

export function filterGenres(genres: Genre[], { query, sort = "title-asc" }: MusicFilterOptions): Genre[] {
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = genres.filter(
    (genre) =>
      normalizedQuery.length === 0 || genre.name.toLowerCase().includes(normalizedQuery)
  );

  return sortItems(filtered, sort, (genre) => genre.name, () => 0);
}

export function filterPlaylists(
  playlists: Playlist[],
  { query, sort = "title-asc" }: MusicFilterOptions
): Playlist[] {
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = playlists.filter(
    (playlist) =>
      normalizedQuery.length === 0 ||
      playlist.title.toLowerCase().includes(normalizedQuery)
  );

  return sortItems(filtered, sort, (playlist) => playlist.title, () => 0);
}

function sortItems<T>(
  items: T[],
  sort: MusicSortOption,
  titleOf: (item: T) => string,
  yearOf: (item: T) => number
): T[] {
  const sorted = [...items];

  switch (sort) {
    case "title-desc":
      return sorted.sort((a, b) => titleOf(b).localeCompare(titleOf(a)));
    case "newest":
      return sorted.sort((a, b) => yearOf(b) - yearOf(a));
    case "oldest":
      return sorted.sort((a, b) => yearOf(a) - yearOf(b));
    case "title-asc":
    default:
      return sorted.sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
  }
}
