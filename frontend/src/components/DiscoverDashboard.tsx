import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, Bookmark, Check, Link2, Play, RefreshCw, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { domAnimation, LazyMotion, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { getCatalog, getMediaRelationships, type MediaRelationship } from "../services/catalogApi";
import { editorialNote, normalizeGenre, sharedCatalogGenres } from "../data/connectionEvidence";
import { mediaItems } from "../data/media";
import type { Media, MediaCategory } from "../types/media";
import "./DiscoverDashboard.css";

const arrivalSeed = mediaItems.find((item) => item.id === "arrival")!;
const arrivalCover = "/images/arrival-feature.jpg";
const storyCover = "/images/story-of-your-life-feature.jpg";
// These two editorial examples also keep the featured panel useful offline.
const arrivalSuggestions = mediaItems.filter(({ id }) => id === "dune-book" || id === "interstellar");
export const featuredConnectionHash = "#arrival-adaptation";

const reviewedConnections = [
  {
    title: "Arrival → Story of Your Life",
    evidence: "Denis Villeneuve’s Arrival (2016) adapts Ted Chiang’s “Story of Your Life.” The short story was first published in 1998 and later appeared in Stories of Your Life and Others.",
    source: "AFI film entry",
    href: "https://catalog.afi.com/Film/70894-ARRIVAL",
  },
  {
    title: "Dune → Frank Herbert’s novel",
    evidence: "Denis Villeneuve’s Dune (2021) adapts part of Frank Herbert’s 1965 novel. The Venice Film Festival credits the novel as the film’s source.",
    source: "Venice Film Festival entry",
    href: "https://www.labiennale.org/en/cinema/2021/lineup/out-competition/dune",
  },
  {
    title: "Interstellar → Hans Zimmer’s soundtrack",
    evidence: "Hans Zimmer composed the score for Christopher Nolan’s Interstellar. WaterTower Music released it as the film’s original soundtrack.",
    source: "WaterTower soundtrack listing",
    href: "https://www.watertower-music.com/release/interstellar-original-motion-picture-soundtrack-expanded-edition/",
  },
] as const;
const mediaLabels: Record<MediaCategory, string> = {
  Movies: "Film", TV: "TV series", Books: "Book", Music: "Music", Games: "Game", Podcasts: "Podcast",
};

function isArrival(item: Media) {
  return item.category === "Movies" && item.title.toLowerCase() === "arrival" &&
    item.creator.toLowerCase().includes("denis villeneuve");
}

function Artwork({ src, title, className }: { src?: string | null; title: string; className: string }) {
  return (
    <span className={className}>
      <span aria-hidden="true">{title.slice(0, 1)}</span>
      {src && <img key={src} src={src} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
    </span>
  );
}

interface DashboardProps {
  selected: Media | null;
  savedIds: string[];
  savingIds: string[];
  onSelect: (item: Media) => void;
  onSave: (id: string) => void;
  onExplore: (item: Media) => void;
  controls: ReactNode;
  featuredConnectionOpen: boolean;
  onFeaturedConnectionChange: (open: boolean) => void;
}

export default function DiscoverDashboard({
  selected, savedIds, savingIds, onSelect, onSave, onExplore, controls, featuredConnectionOpen, onFeaturedConnectionChange,
}: DashboardProps) {
  const reduceMotion = useReducedMotion();
  const [reviewedIndex, setReviewedIndex] = useState(0);
  const reviewed = reviewedConnections[reviewedIndex];
  const [defaultItem, setDefaultItem] = useState<Media | null>(null);
  const [connectionPage, setConnectionPage] = useState<{ id: string; links: MediaRelationship[] }>();
  const item = selected ?? defaultItem ?? arrivalSeed;
  const catalogId = (selected ?? defaultItem)?.id;
  const isFeaturedFilm = isArrival(item);
  const saved = savedIds.includes(item.id);

  const [refreshing, setRefreshing] = useState(false);
  const [refreshResult, setRefreshResult] = useState<{ id: string; reason: string } | null>(null);
  const refreshedIds = useRef(new Set<string>());
  const refreshRequest = useRef<AbortController | null>(null);
  useEffect(() => () => refreshRequest.current?.abort(), [item.id]);

  async function refreshDiscover() {
    if (refreshing) return;
    const controller = new AbortController();
    refreshRequest.current = controller;
    setRefreshing(true);
    setRefreshResult(null);
    const genres = normalizeGenre(item.genre).slice(0, 3);
    const filters = genres.flatMap((genre) => genre === "science fiction" ? ["Science Fiction", "Sci-Fi"] : [genre]);
    try {
      const pages = await Promise.allSettled([undefined, ...filters].map((genre) =>
        getCatalog({ category: "Movies", genre, limit: genre ? 24 : 50 }, controller.signal),
      ));
      if (controller.signal.aborted) return;
      const sourced = new Map(links.filter(({ item: related }) => related.category === "Movies")
        .map((relationship) => [relationship.item.id, relationship]));
      const catalogMovies = pages.flatMap((page) => page.status === "fulfilled" ? page.value.items : []);
      const candidates = [...new Map([...mediaItems.filter((entry) => entry.category === "Movies"),
        ...catalogMovies, ...[...sourced.values()].map(({ item: related }) => related)].map((entry) => [entry.id, entry])).values()]
        .filter((entry) => entry.title.trim().toLowerCase() !== item.title.trim().toLowerCase())
        .map((entry) => ({
          entry, relationship: sourced.get(entry.id),
          genre: sharedCatalogGenres(item, entry)[0],
        }))
        .sort((a, b) => Number(Boolean(b.relationship)) - Number(Boolean(a.relationship)) ||
          Number(Boolean(b.genre)) - Number(Boolean(a.genre)) ||
          (b.entry.popularity_score ?? 0) - (a.entry.popularity_score ?? 0));
      const pick = candidates.find(({ entry }) => !refreshedIds.current.has(entry.id)) ?? candidates[0];
      if (!pick) {
        setRefreshResult({ id: item.id, reason: "There are no other films available right now." });
        return;
      }
      refreshedIds.current.add(item.id);
      if (refreshedIds.current.has(pick.entry.id)) refreshedIds.current.clear();
      setRefreshResult({
        id: pick.entry.id,
        reason: pick.relationship
          ? `Catalog connection to ${item.title}: ${pick.relationship.type.replace(/[_-]/g, " ")}.`
          : pick.genre ? `Shares the ${pick.genre} catalog genre with ${item.title}.`
            : catalogMovies.length ? "A popular film from the catalog." : "A film from the offline catalog.",
      });
      onSelect(pick.entry);
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void getCatalog({ category: "Movies", q: "Arrival", limit: 20 }, controller.signal)
      .then((page) => { if (!controller.signal.aborted) setDefaultItem(page.items.find(isArrival) ?? null); })
      .catch(() => { /* The editorial example is available offline. */ });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!catalogId) return;
    const controller = new AbortController();
    void getMediaRelationships(catalogId, controller.signal)
      .then((links) => { if (!controller.signal.aborted) setConnectionPage({ id: catalogId, links }); })
      .catch(() => { if (!controller.signal.aborted) setConnectionPage({ id: catalogId, links: [] }); });
    return () => controller.abort();
  }, [catalogId]);

  const links = connectionPage?.id === catalogId ? connectionPage?.links ?? [] : [];
  const shownLinks = links
    .filter(({ item: other }) => !isFeaturedFilm || !/stor(?:y|ies) of your life/i.test(other.title))
    .map(({ item: other, type }) => ({ item: other, label: type.replace(/[_-]/g, " ") }));
  if (isFeaturedFilm) {
    for (const suggestion of arrivalSuggestions) {
      if (!shownLinks.some(({ item: other }) => other.title === suggestion.title && other.category === suggestion.category)) {
        shownLinks.push({ item: suggestion, label: "Editorial pick" });
      }
    }
  }
  const visibleLinks = shownLinks.slice(0, isFeaturedFilm ? 2 : 3);

  return (
    <section className="discover-dashboard" aria-label="Discover dashboard">
      <header className="discover-intro">
        <h1>Follow what you love into another medium.</h1>
        <p>Start with a film, book, or album. Follow its connections to what you’ll watch, read, or play next.</p>
        <button type="button" className="discover-outline-action discover-featured-cta" onClick={() => onFeaturedConnectionChange(true)}>
          <BookOpen size={16} aria-hidden="true" /> Try a connection
        </button>
        <button type="button" className="discover-outline-action discover-refresh" onClick={() => void refreshDiscover()} disabled={refreshing}>
          <RefreshCw size={16} aria-hidden="true" /> {refreshing ? "Finding a film…" : "Refresh Discover"}
        </button>
      </header>
      <div className="discover-toolbar" aria-label="Catalog filters">{controls}</div>
      <LazyMotion features={domAnimation}>
        <m.div
          className="discover-workspace"
          id="discover-workspace"
          data-media={item.category}
          initial={reduceMotion ? false : { opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
        >
          <article className="discover-overview" data-media={item.category} aria-labelledby="discover-title">
            <Artwork src={isFeaturedFilm ? arrivalCover : item.image} title={item.title} className="discover-poster" />
            <div className="discover-title-info">
              <h2 id="discover-title" tabIndex={-1}>{item.title}</h2>
              <p className="discover-metadata">{[mediaLabels[item.category], isFeaturedFilm ? "2016" : null, item.genre].filter(Boolean).join(" · ")}</p>
              {refreshResult?.id === item.id && <p className="discover-metadata" role="status">{refreshResult.reason}</p>}
              <p className="discover-credit">{item.creator}</p>
              <p className="discover-description">{isFeaturedFilm
                ? "A linguist is asked to communicate with extraterrestrial visitors. As she learns their language, her experience of time begins to change."
                : item.description || editorialNote(item)}</p>
              <div className="discover-title-actions">
                {item.watch_url && <a className="primary-button" href={item.watch_url} target="_blank" rel="noreferrer">
                  <Play size={16} aria-hidden="true" /> Watch options{item.provider_region ? ` (${item.provider_region})` : ""}
                </a>}
                {catalogId && <button type="button" className={item.watch_url ? "discover-outline-action" : "discover-outline-action discover-save-primary"} onClick={() => onSave(item.id)} disabled={savingIds.includes(item.id)}>
                  {saved ? <Check size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
                  {saved ? "Saved to Library" : "Add to Library"}
                </button>}
                {!isFeaturedFilm && <button type="button" className="discover-outline-action" onClick={() => onExplore(item)}>
                  <Link2 size={16} aria-hidden="true" /> Explore connections
                </button>}
              </div>
            </div>
          </article>

          <aside className="discover-connections" aria-labelledby="discover-connections-heading">
            <div className="discover-connections-heading">
              <h2 id="discover-connections-heading"><Link2 size={17} aria-hidden="true" /> Connected items</h2>
              <button type="button" className="discover-text-action" onClick={() => onExplore(item)}>View all <ArrowRight size={14} aria-hidden="true" /></button>
            </div>
            {isFeaturedFilm && (
              <Dialog.Root open={featuredConnectionOpen} onOpenChange={(open) => { setReviewedIndex(0); onFeaturedConnectionChange(open); }}>
                <Dialog.Trigger asChild>
                  <button type="button" className="discover-relationship discover-relationship-featured" data-media="Books">
                    <Artwork src={storyCover} title="Stories of Your Life and Others" className="discover-book-cover" />
                    <span className="discover-relationship-copy">
                      <span className="discover-relationship-type"><Check size={13} aria-hidden="true" /> Verified adaptation</span>
                      <strong>Stories of Your Life and Others</strong>
                      <small>Book · Ted Chiang</small>
                      <span>The collection includes “Story of Your Life,” the short story that Arrival adapts.</span>
                    </span>
                    <ArrowRight className="discover-relationship-arrow" size={17} aria-hidden="true" />
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="discover-proof-overlay" />
                  <Dialog.Content className="discover-proof" onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    document.querySelector<HTMLElement>(".discover-featured-cta")?.focus({ preventScroll: true });
                  }}>
                    <Dialog.Close className="discover-proof-close" aria-label="Close adaptation details"><X size={20} aria-hidden="true" /></Dialog.Close>
                    <Dialog.Title>{reviewed.title}</Dialog.Title>
                    <Dialog.Description>{reviewed.evidence}</Dialog.Description>
                    <a className="discover-outline-action" href={reviewed.href} target="_blank" rel="noreferrer">
                      <BookOpen size={16} aria-hidden="true" /> {reviewed.source} <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                    <div className="discover-proof-examples" aria-label="More verified connections">
                      {reviewedConnections.map((connection, index) => (
                        <button key={connection.title} type="button" className="discover-text-action"
                          aria-pressed={index === reviewedIndex} onClick={() => setReviewedIndex(index)}>
                          {connection.title}
                        </button>
                      ))}
                    </div>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            )}
            {visibleLinks.map(({ item: related, label }) => (
              <button type="button" className="discover-relationship" data-media={related.category} key={related.id} onClick={() => onSelect(related)}>
                <Artwork src={related.image} title={related.title} className="discover-book-cover" />
                <span className="discover-relationship-copy">
                  <strong>{related.title}</strong>
                  <small>{mediaLabels[related.category]} · {label}</small>
                </span>
                <ArrowRight className="discover-relationship-arrow" size={16} aria-hidden="true" />
              </button>
            ))}
            {!isFeaturedFilm && !visibleLinks.length && <p className="discover-no-links">
              {connectionPage?.id !== catalogId ? "Looking for catalog links…" : "Open the connection explorer to see related genres, creators, and themes."}
            </p>}
          </aside>
        </m.div>
      </LazyMotion>
    </section>
  );
}
