import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, Bookmark, Check, Link2, Pause, Play, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { domAnimation, LazyMotion, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { getCatalog, getMediaRelationships, type MediaRelationship } from "../services/catalogApi";
import { editorialNote } from "../data/connectionEvidence";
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
  const [featureIndex, setFeatureIndex] = useState(0);
  const [pausePreference, setPausePreference] = useState<boolean | null>(null);
  const [heroFocused, setHeroFocused] = useState(false);
  const paused = pausePreference ?? Boolean(reduceMotion);
  const feature = reviewedConnections[featureIndex];
  const seed = mediaItems.find(({ id }) => id === feature.id) ?? arrivalSeed;
  const [reviewedIndex, setReviewedIndex] = useState(0);
  const reviewed = reviewedConnections[reviewedIndex];
  const [featureItem, setFeatureItem] = useState<{ seedId: string; item: Media }>();
  const [connectionPage, setConnectionPage] = useState<{ id: string; links: MediaRelationship[] }>();
  const catalogItem = selected ?? (featureItem?.seedId === seed.id ? featureItem.item : undefined);
  const item = catalogItem ?? seed;
  const catalogId = catalogItem?.id;
  const showFeature = !selected || isArrival(item);
  const heroConnection = selected ? reviewedConnections[0] : feature;
  const isFeaturedFilm = isArrival(item);
  const saved = savedIds.includes(item.id);

  useEffect(() => {
    if (paused || selected || featuredConnectionOpen || heroFocused) return;
    const timer = window.setInterval(() => {
      setFeatureIndex((index) => (index + 1) % reviewedConnections.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [featuredConnectionOpen, heroFocused, paused, selected]);

  useEffect(() => {
    const controller = new AbortController();
    void getCatalog({ category: seed.category, q: seed.title, limit: 20 }, controller.signal)
      .then((page) => {
        const match = page.items.find((entry) => entry.title.toLowerCase() === seed.title.toLowerCase() &&
          entry.creator.toLowerCase().includes(seed.creator.toLowerCase()));
        if (match && !controller.signal.aborted) setFeatureItem({ seedId: seed.id, item: match });
      })
      .catch(() => { /* The editorial example is available offline. */ });
    return () => controller.abort();
  }, [seed]);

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
        <button type="button" className="discover-outline-action discover-featured-cta" onClick={() => { setReviewedIndex(showFeature && !selected ? featureIndex : 0); onFeaturedConnectionChange(true); }}>
          <BookOpen size={16} aria-hidden="true" /> Try a connection
        </button>
      </header>
      <div className="discover-toolbar" aria-label="Catalog filters">{controls}</div>
      {!selected && (
        <div className="discover-feature-controls">
          <button type="button" className="discover-text-action" onClick={() => setPausePreference(!paused)}>
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
            {paused ? "Resume rotation" : "Pause rotation"}
          </button>
        </div>
      )}
      <LazyMotion features={domAnimation}>
        <m.div
          key={selected?.id ?? feature.id}
          className="discover-workspace"
          data-feature={showFeature ? heroConnection.id : undefined}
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
            <Dialog.Root open={featuredConnectionOpen} onOpenChange={(open) => {
              if (open) setReviewedIndex(selected ? 0 : featureIndex);
              onFeaturedConnectionChange(open);
            }}>
              {showFeature && <Dialog.Trigger asChild>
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
                  <Dialog.Content className="discover-proof" onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    document.querySelector<HTMLElement>(".discover-featured-cta")?.focus({ preventScroll: true });
                  }}>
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
            {!showFeature && !visibleLinks.length && <p className="discover-no-links">
              {connectionPage?.id !== catalogId ? "Looking for catalog links…" : "Open the connection explorer to see related genres, creators, and themes."}
            </p>}
          </aside>
        </m.div>
      </LazyMotion>
    </section>
  );
}
