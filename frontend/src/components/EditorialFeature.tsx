import { ArrowDown, ArrowRight, ArrowUpRight, X } from "lucide-react";
import { LazyMotion, domAnimation, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import * as Dialog from "@radix-ui/react-dialog";
import "./EditorialFeature.css";

const filmCover = "/images/arrival-feature.jpg";
const bookCover = "/images/story-of-your-life-feature.jpg";

function FeatureCover({ kind, src, title }: { kind: string; src: string; title: string }) {
  return (
    <div className={`feature-cover feature-cover-${kind}`}>
      <span aria-hidden="true">{title}</span>
      <img src={src} alt={`${title} cover`} width={300} height={450} onError={(event) => {
        event.currentTarget.hidden = true;
      }} />
    </div>
  );
}

export default function EditorialFeature() {
  const reduceMotion = useReducedMotion();

  return (
    <Dialog.Root>
      <section className="editorial-feature" aria-labelledby="discover-heading" data-enter>
        <LazyMotion features={domAnimation}>
          <m.div
            className="editorial-intro"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, ease: "easeOut" }}
          >
            <h1 id="discover-heading">Follow a story <em>across media.</em></h1>
            <p>Start with a film, book, album, or game you love. See where it leads and what connects it to your next find.</p>
            <a className="editorial-browse" href="#discovery">Browse the catalog <ArrowDown size={17} aria-hidden="true" /></a>
          </m.div>
        </LazyMotion>
        <div className="editorial-story">
          <div className="editorial-covers">
            <FeatureCover kind="film" src={filmCover} title="Arrival" />
            <ArrowRight className="editorial-connector" size={23} aria-hidden="true" />
            <FeatureCover kind="book" src={bookCover} title="Stories of Your Life and Others" />
          </div>
          <div className="editorial-story-copy">
            <span className="editorial-relation">Film adaptation</span>
            <h2>Arrival <ArrowRight size={19} aria-hidden="true" /> <em>Story of Your Life</em></h2>
            <p>Denis Villeneuve’s film began with a short story by Ted Chiang.</p>
            <Dialog.Trigger asChild>
              <button className="editorial-action" type="button">
                Explore the connection <ArrowUpRight data-icon="inline-end" size={17} aria-hidden="true" />
              </button>
            </Dialog.Trigger>
          </div>
        </div>
      </section>

      <Dialog.Portal>
        <Dialog.Overlay className="editorial-dialog-overlay" />
        <Dialog.Content className="editorial-dialog">
          <Dialog.Close className="editorial-dialog-close" aria-label="Close connection"><X size={20} aria-hidden="true" /></Dialog.Close>
          <span className="editorial-relation">Film adaptation</span>
          <Dialog.Title>From page to screen</Dialog.Title>
          <Dialog.Description>Arrival adapts Ted Chiang’s “Story of Your Life.” Both follow a linguist whose encounter with aliens changes how she experiences time.</Dialog.Description>
          <dl className="editorial-credits">
            <div><dt>Film</dt><dd>Arrival · Denis Villeneuve · 2016</dd></div>
            <div><dt>Short story</dt><dd>Story of Your Life · Ted Chiang · 1998</dd></div>
          </dl>
          <a className="editorial-source" href="https://catalog.afi.com/Film/70894-ARRIVAL" target="_blank" rel="noreferrer">
            Read the AFI film entry <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
