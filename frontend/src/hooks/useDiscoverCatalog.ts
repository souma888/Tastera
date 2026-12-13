import { useEffect, useState } from "react";
import { mediaItems } from "../data/media";
import { getCatalog, getCatalogFilters, getSemanticCatalog } from "../services/catalogApi";
import type { Media, MediaFilter } from "../types/media";

export const categories: MediaFilter[] = ["All", "Movies", "TV", "Books", "Music", "Games", "Podcasts"];

const pageSizes = [50, 100, 150];

function readFilters() {
  const query = new URLSearchParams(window.location.search);
  const preferredSize = Number(localStorage.getItem("tastera_catalog_page_size"));
  const urlSize = Number(query.get("size"));
  const page = Number(query.get("p"));
  return {
    category: categories.find((category) => category === query.get("media")) ?? "All",
    search: query.get("q") ?? "",
    searchMode: query.get("mode") === "semantic" ? "semantic" as const : "keyword" as const,
    pageNumber: Number.isSafeInteger(page) && page > 0 ? page : 1,
    pageSize: pageSizes.includes(urlSize) ? urlSize : pageSizes.includes(preferredSize) ? preferredSize : 50,
    genreFilter: query.get("genre") || "All genres",
    languageFilter: query.get("lang") || "All languages",
  };
}

export function useDiscoverCatalog(enabled: boolean) {
  const [category, setCategory] = useState<MediaFilter>(() => readFilters().category);
  const [search, setSearch] = useState(() => readFilters().search);
  const [searchMode, setSearchMode] = useState<"keyword" | "semantic">(() => readFilters().searchMode);
  const [pageNumber, setPageNumber] = useState(() => readFilters().pageNumber);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(mediaItems.length);
  const [pageSize, setPageSize] = useState(() => readFilters().pageSize);
  const [unavailableMusicArtwork, setUnavailableMusicArtwork] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<Media[]>(mediaItems);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [genreFilter, setGenreFilter] = useState(() => readFilters().genreFilter);
  const [availableGenres, setAvailableGenres] = useState<string[]>([]);
  const [languageFilter, setLanguageFilter] = useState(() => readFilters().languageFilter);
  const [availableLanguages, setAvailableLanguages] = useState<string[]>([]);

  useEffect(() => {
    function restore() {
      const filters = readFilters();
      setCategory(filters.category);
      setSearch(filters.search);
      setSearchMode(filters.searchMode);
      setPageNumber(filters.pageNumber);
      setPageSize(filters.pageSize);
      setGenreFilter(filters.genreFilter);
      setLanguageFilter(filters.languageFilter);
    }
    if (!enabled) return;
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const url = new URL(window.location.href);
    for (const [key, value] of [
      ["q", search.trim()], ["media", category === "All" ? "" : category],
      ["mode", searchMode === "semantic" ? searchMode : ""],
      ["p", pageNumber > 1 ? String(pageNumber) : ""],
      ["lang", languageFilter === "All languages" ? "" : languageFilter],
      ["genre", genreFilter === "All genres" ? "" : genreFilter],
      ["size", pageSize === 50 ? "" : String(pageSize)],
    ]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [enabled, search, category, searchMode, pageNumber, languageFilter, genreFilter, pageSize]);

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    const searchQuery = search.trim();
    const loadCatalog = window.setTimeout(async () => {
      setIsCatalogLoading(true);
      setCatalogError(null);

      try {
        if (searchMode === "semantic" && searchQuery && searchQuery.length < 3) {
          setCatalog([]);
          setTotalPages(0);
          setTotalItems(0);
          setCatalogError("Enter at least 3 characters to search by meaning.");
          return;
        }
        if (searchMode === "semantic" && searchQuery) {
          const page = await getSemanticCatalog(searchQuery, {
            category: category === "All" ? undefined : category,
            language: languageFilter === "All languages" ? undefined : languageFilter,
            limit: Math.min(pageSize, 50),
            signal: controller.signal,
          });
          setCatalog(page.items.map((result) => result.item).filter((item) => item.category !== "Music" || (item.image && !unavailableMusicArtwork.includes(item.id))));
          setTotalPages(1);
          setTotalItems(page.total);
        } else {
          const page = await getCatalog(
            {
              category: category === "All" ? undefined : category,
              language: languageFilter === "All languages" ? undefined : languageFilter,
              q: searchQuery || undefined,
              genre: genreFilter === "All genres" ? undefined : genreFilter,
              page: pageNumber,
              limit: pageSize,
            },
            controller.signal,
          );
          setCatalog(page.items.filter((item) => item.category !== "Music" || (item.image && !unavailableMusicArtwork.includes(item.id))));
          setTotalPages(page.total_pages);
          setTotalItems(page.total);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;

        if (searchMode === "semantic") {
          setCatalog([]);
          setTotalPages(0);
          setTotalItems(0);
          setCatalogError(error instanceof Error ? error.message : "Semantic search is unavailable right now.");
        } else {
          setCatalog(mediaItems.filter((item) => item.category !== "Music" || (item.image && !unavailableMusicArtwork.includes(item.id))));
          setTotalPages(1);
          setTotalItems(mediaItems.length);
          setCatalogError("The catalog API is unavailable, so you are viewing the local demo collection.");
        }
      } finally {
        if (!controller.signal.aborted) setIsCatalogLoading(false);
      }
    }, searchQuery ? 250 : 0);

    return () => {
      window.clearTimeout(loadCatalog);
      controller.abort();
    };
  }, [enabled, category, genreFilter, languageFilter, search, searchMode, pageNumber, pageSize, unavailableMusicArtwork]);

  useEffect(() => {
    const controller = new AbortController();
    getCatalogFilters(category === "All" ? undefined : category)
      .then((filters) => {
        if (!controller.signal.aborted) {
          setAvailableGenres(filters.genres);
          setAvailableLanguages(filters.languages);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setAvailableGenres([]);
          setAvailableLanguages([]);
        }
      });
    return () => controller.abort();
  }, [category]);

  return {
    category, setCategory, search, setSearch, searchMode, setSearchMode, pageNumber, setPageNumber,
    totalPages, totalItems, pageSize, setPageSize, setUnavailableMusicArtwork, catalog, isCatalogLoading,
    catalogError, genreFilter, setGenreFilter, availableGenres, languageFilter, setLanguageFilter, availableLanguages,
  };
}
