"use client";

import { useEffect, useMemo, useState } from "react";

export type HandbookSection = "savoir" | "sauces";

export type HandbookEntry = {
  id: string;
  category: string;
  kicker: string;
  title: string;
  subtitle: string;
  intro: string;
  points: string[];
  maison: string;
  restaurant: string;
  watchout: string;
  rescue?: string;
  illustrations?: { file: string; verdict?: "right" | "wrong"; alt: string; caption: string }[];
  meta: { temp: string; tool: string; pair: string };
};

type HandbookData = {
  savoir: HandbookEntry[];
  sauces: HandbookEntry[];
  meta?: Record<HandbookSection, string[]>;
};

let cache: HandbookData | null = null;
let inflight: Promise<HandbookData> | null = null;

function load(): Promise<HandbookData> {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetch("handbook-data.json")
      .then((r) => (r.ok ? (r.json() as Promise<HandbookData>) : Promise.reject()))
      .then((d) => (cache = d))
      .catch((e) => {
        inflight = null;
        throw e;
      });
  }
  return inflight;
}

export default function HandbookView({
  section,
  entryId,
  onSelectEntry,
}: {
  section: HandbookSection;
  entryId: string | null;
  onSelectEntry: (id: string | null) => void;
}) {
  const [data, setData] = useState<HandbookData | null>(cache);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Alla");

  useEffect(() => {
    let active = true;
    load()
      .then((d) => { if (active) { setData(d); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  const [heroKicker, heroPrefix, heroAccent, heroSub, placeholder, listTitle] = data?.meta?.[section] || ["", "", "", "", "", ""];
  const entries = useMemo(() => data?.[section] || [], [data, section]);
  const categories = useMemo(() => ["Alla", ...new Set(entries.map((e) => e.category))], [entries]);
  const selected = useMemo(() => (entryId ? entries.find((e) => e.id === entryId) || null : null), [entries, entryId]);
  const filtered = useMemo(() => {
    const q = query.toLocaleLowerCase("sv").trim();
    return entries.filter((i) =>
      (category === "Alla" || i.category === category) &&
      (!q || `${i.title} ${i.subtitle} ${i.kicker} ${i.category} ${i.intro} ${i.maison} ${i.restaurant} ${i.meta.pair}`.toLocaleLowerCase("sv").includes(q))
    );
  }, [entries, category, query]);

  const pick = (id: string | null) => { onSelectEntry(id); window.scrollTo({ top: 0, behavior: "smooth" }); };

  return <>
    <section className="homeHero">
      <div className="heroIntro">
        <p className="kicker">{heroKicker}</p>
        <h1>{heroPrefix}<i>{heroAccent}</i></h1>
        <p className="hbSub">{heroSub}</p>
      </div>
      <div className="searchPanel">
        <label>
          <span>SÖK I HANDBOKEN</span>
          <input value={query} onChange={(e) => { setQuery(e.target.value); if (selected) onSelectEntry(null); }} placeholder={placeholder} />
        </label>
        <div className="hbPills">
          {categories.map((cat) => (
            <button key={cat} type="button" className={category === cat ? "active" : ""} onClick={() => { setCategory(cat); if (selected) onSelectEntry(null); }}>{cat}</button>
          ))}
        </div>
      </div>
    </section>

    <section className="latest">
      {error || !data ? (
        <div className="noResults"><b>{error ? "Kunde inte ladda handboken." : "Laddar handboken…"}</b></div>
      ) : selected ? (
        <article className="hbDetail">
          <button type="button" className="back hbBack" onClick={() => pick(null)}>← Tillbaka till {heroPrefix}{heroAccent}</button>
          <div className="paper hbPaper">
            <header className="hbHead">
              <p className="kicker">{selected.kicker}</p>
              <h2>{selected.title}</h2>
              <p className="hbLead">{selected.subtitle}</p>
              <p className="hbIntro">{selected.intro}</p>
            </header>
            <div className="hbFacts">
              <div><span className="kicker">Temperatur / Tid</span><b>{selected.meta.temp}</b></div>
              <div><span className="kicker">Kärl &amp; Redskap</span><b>{selected.meta.tool}</b></div>
              <div><span className="kicker">Passar till</span><b>{selected.meta.pair}</b></div>
            </div>
            <section className="hbPoints">
              <h4>I praktiken</h4>
              <ul>{selected.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </section>
            {selected.illustrations?.length ? (
              <section className={`hbGallery${selected.illustrations.length === 1 ? " single" : ""}`}>
                {selected.illustrations.map((pic, i) => (
                  <figure key={i} className="hbFig">
                    {pic.verdict && <span className={`hbVerdict ${pic.verdict}`}>{pic.verdict === "right" ? "✓ RÄTT" : "✕ FEL"}</span>}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={pic.file} alt={pic.alt} loading="lazy" />
                    <figcaption>{pic.caption}</figcaption>
                  </figure>
                ))}
              </section>
            ) : null}
            <section className="hbCompare">
              <div className="paper"><p className="kicker">VARDAGENS VÄG</p><h3>À la maison</h3><p>{selected.maison}</p></div>
              <div className="why hbResto"><p className="kicker">FINKROGSKONST</p><h3>Au restaurant</h3><p>{selected.restaurant}</p></div>
            </section>
            <div className="hbNotes">
              <div className="hbWatch"><span className="kicker">Se upp för</span><p>{selected.watchout}</p></div>
              {selected.rescue && <div className="hbRescue"><span className="kicker">Räddning</span><p>{selected.rescue}</p></div>}
            </div>
          </div>
        </article>
      ) : (
        <>
          <div className="latestHead">
            <div><p className="kicker">KARTOTEK</p><h2>{listTitle}</h2></div>
            <p>{filtered.length} {filtered.length === 1 ? "post" : "poster"}</p>
          </div>
          {filtered.length === 0 ? (
            <div className="noResults"><b>Inga poster matchade din sökning</b><span>Prova ett annat ord eller rensa filtret.</span></div>
          ) : (
            <div className="hbGrid">
              {filtered.map((item) => (
                <button key={item.id} type="button" className="paper hbCard" onClick={() => pick(item.id)}>
                  <div className="hbCardTop"><span className="kicker">{item.category}</span><span className="hbBadge">Maison / Resto</span></div>
                  <h3>{item.title}</h3>
                  <p className="hbCardSub">{item.subtitle}</p>
                  <p className="hbCardIntro">{item.intro}</p>
                  <span className="hbCardLink">Läs guiden →</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  </>;
}
