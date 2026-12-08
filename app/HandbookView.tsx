"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type HandbookSection = "savoir" | "sauces";

export type SauceRecipe = {
  yield: string;
  time: string;
  method?: string;
  ingredients: string[];
  steps: string[];
};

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
  recipe?: SauceRecipe;
  illustrations?: { file: string; verdict?: "right" | "wrong"; alt: string; caption: string }[];
  meta: { temp: string; tool: string; pair: string };
};

type HandbookData = {
  savoir: HandbookEntry[];
  sauces: HandbookEntry[];
  meta?: Record<HandbookSection, string[]>;
  links?: [string, HandbookSection, string, string][];
};

let cache: HandbookData | null = null;
let inflight: Promise<HandbookData> | null = null;

export function loadHandbookData(): Promise<HandbookData> {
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

export function RecipeHandbookLinks({
  text,
  onOpen,
}: {
  text: string;
  onOpen: (section: HandbookSection, id: string) => void;
}) {
  const [links, setLinks] = useState<HandbookData["links"]>(cache?.links);
  useEffect(() => {
    let active = true;
    loadHandbookData().then((d) => { if (active) setLinks(d.links); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const matches = useMemo(() => {
    if (!links?.length) return [];
    const low = text.toLocaleLowerCase("sv");
    const seen = new Set<string>();
    const out: [HandbookSection, string, string][] = [];
    for (const [kw, sec, id, label] of links) {
      if (seen.has(id) || !low.includes(kw)) continue;
      seen.add(id);
      out.push([sec, id, label]);
      if (out.length >= 6) break;
    }
    return out;
  }, [links, text]);

  if (!matches.length) return null;
  return (
    <div className="paper hbLinks">
      <h3>Ur handboken</h3>
      <div>
        {matches.map(([sec, id, label]) => (
          <button key={id} type="button" onClick={() => onOpen(sec, id)}>
            {label} →
          </button>
        ))}
      </div>
    </div>
  );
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
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [pins, setPins] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try { return JSON.parse(localStorage.getItem("carnet-hb-pins") || "{}"); } catch { return {}; }
  });
  const savedScrollRef = useRef<number>(0);
  const detailRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    loadHandbookData()
      .then((d) => { if (active) { setData(d); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  const togglePin = (id: string) => {
    setPins((cur) => {
      const next = { ...cur };
      if (next[id]) delete next[id];
      else next[id] = true;
      try { localStorage.setItem("carnet-hb-pins", JSON.stringify(next)); } catch { void 0; }
      return next;
    });
  };

  const [heroKicker, heroPrefix, heroAccent, heroSub, placeholder, listTitle] = data?.meta?.[section] || ["", "", "", "", "", ""];
  const entries = useMemo(() => data?.[section] || [], [data, section]);
  const categories = useMemo(() => ["Alla", "★ Favoriter", ...new Set(entries.map((e) => e.category))], [entries]);
  const selected = useMemo(() => (entryId ? entries.find((e) => e.id === entryId) || null : null), [entries, entryId]);
  const filtered = useMemo(() => {
    const q = query.toLocaleLowerCase("sv").trim();
    return entries
      .filter((i) =>
        (category === "Alla" || (category === "★ Favoriter" ? Boolean(pins[i.id]) : i.category === category)) &&
        (!q || `${i.title} ${i.subtitle} ${i.kicker} ${i.category} ${i.intro} ${i.maison} ${i.restaurant} ${i.meta.pair}`.toLocaleLowerCase("sv").includes(q))
      )
      .sort((a, b) => Number(Boolean(pins[b.id])) - Number(Boolean(pins[a.id])));
  }, [entries, category, query, pins]);

  const openEntry = (id: string) => {
    savedScrollRef.current = window.scrollY;
    setChecked({});
    onSelectEntry(id);
    requestAnimationFrame(() => {
      const el = detailRef.current;
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 16;
        if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
      }
    });
  };

  const closeEntry = () => {
    const y = savedScrollRef.current;
    onSelectEntry(null);
    requestAnimationFrame(() => {
      window.scrollTo({ top: y, behavior: "auto" });
    });
  };

  return <>
    {!selected && (
      <section className="homeHero">
        <div className="heroIntro">
          <p className="kicker">{heroKicker}</p>
          <h1>{heroPrefix}<i>{heroAccent}</i></h1>
          <p className="hbSub">{heroSub}</p>
        </div>
        <div className="searchPanel">
          <label>
            <span>SÖK I HANDBOKEN</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} />
          </label>
          <div className="hbPills">
            {categories.map((cat) => (
              <button key={cat} type="button" className={category === cat ? "active" : ""} onClick={() => setCategory(cat)}>{cat}</button>
            ))}
          </div>
        </div>
      </section>
    )}

    <section className="latest">
      {error || !data ? (
        <div className="noResults"><b>{error ? "Kunde inte ladda handboken." : "Laddar handboken…"}</b></div>
      ) : selected ? (
        <article className="hbDetail" ref={detailRef}>
          <div className="hbBar">
            <button type="button" className="back hbBack" onClick={closeEntry}>← Tillbaka till {heroPrefix}{heroAccent}</button>
            <button type="button" className={`back hbBack hbPin${pins[selected.id] ? " on" : ""}`} onClick={() => togglePin(selected.id)}>{pins[selected.id] ? "★ Pinnad" : "☆ Pinna favorit"}</button>
          </div>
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

            {selected.recipe && (
              <section className="hbRecipe" aria-label="Recept">
                <div className="hbRecipeHead">
                  <div>
                    <p className="kicker">RECEPT · STEG FÖR STEG</p>
                    <h3>Så gör du {selected.title}</h3>
                  </div>
                  <div className="hbRecipeMeta">
                    <span>{selected.recipe.yield}</span>
                    <span>◷ {selected.recipe.time}</span>
                    {selected.recipe.method && <span className="hbMethodTag">✦ {selected.recipe.method}</span>}
                  </div>
                </div>
                <div className="hbRecipeCols">
                  <div className="hbRecipeIng">
                    <h4>Ingredienser</h4>
                    <ul>
                      {selected.recipe.ingredients.map((item, idx) => {
                        const key = `${selected.id}-${idx}`;
                        const done = Boolean(checked[key]);
                        return (
                          <li key={key} className={done ? "checked" : ""}>
                            <button type="button" className="ingredientButton" aria-pressed={done} onClick={() => setChecked((c) => ({ ...c, [key]: !c[key] }))}>
                              {item}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <div className="hbRecipeSteps">
                    <h4>Gör så här</h4>
                    <ol>
                      {selected.recipe.steps.map((step, idx) => (
                        <li key={idx}><i>{idx + 1}</i><span>{step}</span></li>
                      ))}
                    </ol>
                  </div>
                </div>
              </section>
            )}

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
                <div key={item.id} className="paper hbCard" onClick={() => openEntry(item.id)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openEntry(item.id); } }}>
                  <div className="hbCardTop">
                    <span className="kicker">{item.category}</span>
                    <button type="button" className={`hbStar${pins[item.id] ? " on" : ""}`} aria-label={pins[item.id] ? "Avpinna favorit" : "Pinna favorit"} onClick={(e) => { e.stopPropagation(); togglePin(item.id); }}>{pins[item.id] ? "★" : "☆"}</button>
                  </div>
                  <h3>{item.title}</h3>
                  <p className="hbCardSub">{item.subtitle}</p>
                  <p className="hbCardIntro">{item.intro}</p>
                  <span className="hbCardLink">{item.recipe ? "Öppna recept & guide →" : "Läs guiden →"}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  </>;
}
