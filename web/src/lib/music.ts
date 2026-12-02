export type MusicSortOption = "title-asc" | "title-desc" | "newest" | "oldest" | "added" | "popular";

export const TITLE_SORTS: MusicSortOption[] = ["title-asc", "title-desc"];
export const RELEASE_SORTS: MusicSortOption[] = [...TITLE_SORTS, "newest", "oldest"];
export const ALBUM_SORTS: MusicSortOption[] = [...RELEASE_SORTS, "added", "popular"];
