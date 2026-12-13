import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, ArrowUpRight, BookOpen, Bookmark, Check, Link2, Pause, Play, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { domAnimation, LazyMotion, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { getCatalog, getMediaRelationships, type MediaRelationship } from "../services/catalogApi";
import { editorialNote, sharedCatalogGenres } from "../data/connectionEvidence";
import { mediaItems } from "../data/media";
import type { Media, MediaCategory } from "../types/media";
import "./DiscoverDashboard.css";

const arrivalSeed = mediaItems.find((item) => item.id === "arrival")!;
const arrivalCover = "/images/arrival-feature.jpg";
const storyCover = "/images/story-of-your-life-feature.jpg";
export const featuredConnectionHash = "#arrival-adaptation";

const reviewedConnections = [
  {
    id: "arrival",
    target: "Stories of Your Life and Others",
    credit: "Book · Ted Chiang",
    label: "Verified adaptation",
    artwork: storyCover,
    targetCategory: "Books",
    title: "Arrival → Story of Your Life",
    evidence: "Denis Villeneuve’s Arrival (2016) adapts Ted Chiang’s “Story of Your Life.” The short story was first published in 1998 and later appeared in Stories of Your Life and Others.",
    source: "AFI film entry",
    href: "https://catalog.afi.com/Film/70894-ARRIVAL",
  },
  {
    id: "dune-book",
    target: "Dune (2021)",
    credit: "Film · Denis Villeneuve",
    label: "Verified adaptation",
    artwork: "https://image.tmdb.org/t/p/w500/d5NXSklXo0qyIYkgV94XAgMIckC.jpg",
    targetCategory: "Movies",
    title: "Dune → Frank Herbert’s novel",
    evidence: "Denis Villeneuve’s Dune (2021) adapts part of Frank Herbert’s 1965 novel. The Venice Film Festival credits the novel as the film’s source.",
    source: "Venice Film Festival entry",
    href: "https://www.labiennale.org/en/cinema/2021/lineup/out-competition/dune",
  },
  {
    id: "interstellar",
    target: "Interstellar (Original Motion Picture Soundtrack)",
    credit: "Music · Hans Zimmer",
    label: "Original score",
    artwork: null,
    targetCategory: "Music",
    title: "Interstellar → Hans Zimmer’s soundtrack",
    evidence: "Hans Zimmer composed the score for Christopher Nolan’s Interstellar. WaterTower Music released it as the film’s original soundtrack.",
    source: "WaterTower soundtrack listing",
    href: "https://www.watertower-music.com/release/interstellar-original-motion-picture-soundtrack-expanded-edition/",
  },
] as const;
const mediaLabels: Record<MediaCategory, string> = {
  Movies: "Film", TV: "TV series", Books: "Book", Music: "Music", Games: "Game", Podcasts: "Podcast",
};

function titleKey(item: Media) {
  return `${item.category}:${item.title.trim().toLowerCase()}`;
}

function catalogMatch(item: Media, other: Media) {
  if (titleKey(item) === titleKey(other)) return "";
  const creator = item.creator.trim().toLowerCase();
  if (creator && creator !== "unknown" && creator === other.creator.trim().toLowerCase()) return "Same creator";
  const genre = sharedCatalogGenres(item, other)[0];
  return genre ? `Shared genre · ${genre}` : "";
}

const featuredSeeds = reviewedConnections.map(({ id }) => mediaItems.find((item) => item.id === id) ?? arrivalSeed);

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
  featuredConnectionOpen: boolean;
  onFeaturedConnectionChange: (open: boolean) => void;
}

export default function DiscoverDashboard({
  selected, savedIds, savingIds, onSelect, onSave, onExplore, featuredConnectionOpen, onFeaturedConnectionChange,
}: DashboardProps) {
  const reduceMotion = useReducedMotion();
  const [featureIndex, setFeatureIndex] = useState(0);
  const [pausePreference, setPausePreference] = useState<boolean | null>(null);
  const [heroFocused, setHeroFocused] = useState(false);
  const paused = pausePreference ?? Boolean(reduceMotion);
  const [liveCatalog, setLiveCatalog] = useState<Media[]>([]);
  const pool = useMemo(() => [...new Map([...mediaItems, ...liveCatalog].map((entry) => [titleKey(entry), entry])).values()], [liveCatalog]);
  const features = useMemo(() => {
    const reviewedKeys = new Set(featuredSeeds.map(titleKey));
    const eligible = pool.filter((entry) => !reviewedKeys.has(titleKey(entry)) &&
      pool.filter((other) => catalogMatch(entry, other)).length >= 2);
    const films = eligible.filter(({ category }) => category === "Movies");
    const otherMedia = eligible.filter(({ category }) => category !== "Movies");
    const interleaved = Array.from({ length: Math.max(films.length, otherMedia.length) }, (_, index) =>
      [films[index], otherMedia[index]].filter(Boolean));
    const curated = featuredSeeds.map((seed) => liveCatalog.find((entry) =>
      titleKey(entry) === titleKey(seed) && entry.creator.toLowerCase().includes(seed.creator.toLowerCase())) ?? seed);
    return [...curated, ...interleaved.flat().slice(0, 30)];
  }, [liveCatalog, pool]);
  const [reviewedIndex, setReviewedIndex] = useState(0);
  const reviewed = reviewedConnections[reviewedIndex];
  const [connectionPage, setConnectionPage] = useState<{ id: string; links: MediaRelationship[] }>();
  const item = selected ?? features[featureIndex % features.length];
  const catalogId = item.id;
  const heroConnectionIndex = reviewedConnections.findIndex((_, index) => titleKey(featuredSeeds[index]) === titleKey(item));
  const heroConnection = reviewedConnections[heroConnectionIndex];
  const isFeaturedFilm = isArrival(item);
  const saved = savedIds.includes(item.id);
  const description = isFeaturedFilm
    ? "A linguist is asked to communicate with extraterrestrial visitors. As she learns their language, her experience of time begins to change."
    : (item.description || editorialNote(item)).replace(/\s*Open Library reader ratings:.*$/is, "").trim();
  const preview = !selected && description.length > 360
    ? description.slice(0, 360).replace(/\s+\S*$/, "") + "…"
    : description;

  function moveFeature(direction: number) {
    setFeatureIndex((index) => (index % features.length + direction + features.length) % features.length);
  }

  useEffect(() => {
    if (paused || selected || featuredConnectionOpen || heroFocused) return;
    const timer = window.setTimeout(() => {
      setFeatureIndex((index) => index + 1);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [featureIndex, featuredConnectionOpen, heroFocused, paused, selected]);

  useEffect(() => {
    const controller = new AbortController();
    const queries = [
      ...(["Movies", "Books", "Music"] as const).map((category) => ({ category, limit: 45 })),
      { category: "Movies" as const, q: "Arrival", limit: 20 },
    ];
    for (const query of queries) {
      void getCatalog(query, controller.signal)
        .then(({ items }) => {
          if (!controller.signal.aborted) setLiveCatalog((current) => [...current, ...items]);
        })
        .catch(() => { /* The demo catalog also supplies eligible features. */ });
    }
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
  const sourced = links.map(({ item: other, type }) => ({ item: other, label: type.replace(/[_-]/g, " ") }));
  const matches = pool
    .map((other) => ({ item: other, label: catalogMatch(item, other) }))
    .filter(({ label }) => label)
    .sort((left, right) => Number(right.item.category !== item.category) - Number(left.item.category !== item.category) ||
      (right.item.popularity_score ?? 0) - (left.item.popularity_score ?? 0));
  const seen = new Set([titleKey(item)]);
  const visibleLinks = [...sourced, ...matches].filter(({ item: other }) => {
    const key = titleKey(other);
    if (seen.has(key) || (isFeaturedFilm && /stor(?:y|ies) of your life/i.test(other.title)) ||
      (heroConnection?.id === "dune-book" && other.category === "Movies" && /^dune(?: \(2021\))?$/i.test(other.title)) ||
      (heroConnection?.id === "interstellar" && other.category === "Music" && /interstellar/i.test(other.title))) return false;
    seen.add(key);
    return true;
  }).slice(0, heroConnection ? 2 : 3);

  return (
    <section className="discover-dashboard" aria-label="Discover dashboard">
      <header className="discover-intro">
        <div>
          <h1>Follow what you love into another medium.</h1>
          <p>Start with a film, book, or album. Follow its connections to what you’ll watch, read, or play next.</p>
        </div>
        {!selected && (
          <div className="discover-feature-controls" role="group" aria-label="Featured title controls">
            <button type="button" className="discover-text-action discover-feature-arrow" aria-label="Previous featured title" onClick={() => moveFeature(-1)}>
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <button type="button" className="discover-text-action" onClick={() => setPausePreference(!paused)}>
              {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
              {paused ? "Resume rotation" : "Pause rotation"}
            </button>
            <button type="button" className="discover-text-action discover-feature-arrow" aria-label="Next featured title" onClick={() => moveFeature(1)}>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
        )}
      </header>
      <LazyMotion features={domAnimation}>
        <m.div
          key={titleKey(item)}
          className="discover-workspace"
          data-feature={heroConnection?.id}
          id="discover-workspace"
          onFocusCapture={() => setHeroFocused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setHeroFocused(false);
          }}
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
              <p className="discover-credit">{item.creator}</p>
              {preview && (
                <div className="discover-description" tabIndex={preview.length > 170 ? 0 : undefined}>
                  {preview}
                </div>
              )}
              <div className="discover-title-actions">
                {item.watch_url && <a className="primary-button" href={item.watch_url} target="_blank" rel="noreferrer">
                  <Play size={16} aria-hidden="true" /> Watch options{item.provider_region ? ` (${item.provider_region})` : ""}
                </a>}
                {!mediaItems.some((entry) => entry.id === item.id) && <button type="button" className={item.watch_url ? "discover-outline-action" : "discover-outline-action discover-save-primary"} onClick={() => onSave(item.id)} disabled={savingIds.includes(item.id)}>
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
            <Dialog.Root open={featuredConnectionOpen} onOpenChange={(open) => {
              if (open) setReviewedIndex(Math.max(0, heroConnectionIndex));
              onFeaturedConnectionChange(open);
            }}>
              {heroConnection && <Dialog.Trigger asChild>
                  <button type="button" className="discover-relationship discover-relationship-featured" data-media={heroConnection.targetCategory}>
                    <Artwork src={heroConnection.artwork} title={heroConnection.target} className="discover-book-cover" />
                    <span className="discover-relationship-copy">
                      <span className="discover-relationship-type"><Check size={13} aria-hidden="true" /> {heroConnection.label}</span>
                      <strong>{heroConnection.target}</strong>
                      <small>{heroConnection.credit}</small>
                      <span>{heroConnection.evidence}</span>
                    </span>
                    <ArrowRight className="discover-relationship-arrow" size={17} aria-hidden="true" />
                  </button>
                </Dialog.Trigger>}
                <Dialog.Portal>
                  <Dialog.Overlay className="discover-proof-overlay" />
                  <Dialog.Content className="discover-proof">
                    <Dialog.Close className="discover-proof-close" aria-label="Close connection details"><X size={20} aria-hidden="true" /></Dialog.Close>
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
            {!heroConnection && !visibleLinks.length && <p className="discover-no-links">
              {connectionPage?.id !== catalogId ? "Looking for catalog links…" : "Open the connection explorer to see related genres, creators, and themes."}
            </p>}
          </aside>
        </m.div>
      </LazyMotion>
    </section>
  );
}
