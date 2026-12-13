import type { Media } from "../types/media";

const genericGenres = new Set(["genre not provided", "unclassified", "unknown", "game", "album", "podcast"]);

export function normalizeGenre(value: string) {
  return value.toLowerCase().replace(/\bsci[ -]?fi\b/g, "science fiction")
    .split(/[,;|/]/).map((part) => part.trim()).filter((part) => part && !genericGenres.has(part));
}

export function sharedCatalogGenres(source: Media, candidate: Media) {
  const candidateGenres = new Set(normalizeGenre(candidate.genre));
  return [...new Set(normalizeGenre(source.genre).filter((genre) => candidateGenres.has(genre)))];
}

export function editorialNote(item: Media) {
  const note = item.connection.trim();
  if (/imported from|not (?:been )?reviewed|core metadata|cover linked from/i.test(note)) return "";
  return note;
}
