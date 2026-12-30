"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { parseBaseServings, RecipeHandbookLinks, type HandbookSection } from "./HandbookView";
import { scaleIngredientText } from "./portion-scaling.mjs";
import { matchesSearchQuery } from "./search-utils.mjs";
import StepTimer from "./StepTimer";
import type { StepTimerDefinition } from "./step-timers.mjs";

export type SoupVariant = {
  title: string;
  tag: string;
  summary: string;
  how: string;
};

export type SoupMacros = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type SoupEntry = {
  id: string;
  category: string;
  kicker: string;
  title: string;
  frenchTitle: string;
  subtitle: string;
  intro: string;
  image?: string;
  imageAlt?: string;
  style: "Krämig" | "Klar" | "Matig" | "Kall";
  recipe: {
    yield: string;
    time: string;
    activeTime: string;
    method?: string;
    ingredients: string[];
    steps: string[];
    timers?: StepTimerDefinition[];
  };
  variants: SoupVariant[];
  macros: SoupMacros;
  allergens: string[];
  servingTips: string[];
  storage: { fridge: string; freeze: string; reheat: string };
  points: string[];
  maison: string;
  restaurant: string;
  watchout: string;
  rescue?: string;
  meta: { temp: string; tool: string; pair: string };
};

type SoupsData = {
  meta: {
    kicker: string;
    titlePrefix: string;
    titleAccent: string;
    subtitle: string;
    placeholder: string;
    listTitle: string;
  };
  soups: SoupEntry[];
};

const APP_VERSION = (import.meta as { env?: { VITE_APP_VERSION?: string } }).env?.VITE_APP_VERSION || "";

function withAppVersion(url: string): string {
  return APP_VERSION ? `${url}${url.includes("?") ? "&" : "?"}v=${encodeURIComponent(APP_VERSION)}` : url;
}

let cache: SoupsData | null = null;
let inflight: Promise<SoupsData> | null = null;
const scrollStore = new Map<string, number>();

function saveSoupScroll(y: number) {
  scrollStore.set("soupes", y);
}

function readSoupScroll(): number {
  return scrollStore.get("soupes") || 0;
}

export function loadSoupsData(): Promise<SoupsData> {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetch(withAppVersion("soups-data.json"), { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<SoupsData>) : Promise.reject()))
      .then((d) => (cache = d))
      .catch((e) => {
        inflight = null;
        throw e;
      });
  }
  return inflight;
}

const MACRO_LABELS: [keyof SoupMacros, string, string][] = [
  ["kcal", "Kalorier", " kcal"],
  ["protein", "Protein", " g"],
  ["carbs", "Kolhydrater", " g"],
  ["fat", "Fett", " g"],
  ["fiber", "Fiber", " g"],
];

const STYLES: ("Alla" | SoupEntry["style"])[] = ["Alla", "Krämig", "Klar", "Matig", "Kall"];

function SoupDetailBody({
  entry,
  defaultServings,
  checked,
  onToggleCheck,
  onOpenHandbook,
}: {
  entry: SoupEntry;
  defaultServings?: number;
  checked: Record<string, boolean>;
  onToggleCheck: (key: string) => void;
  onOpenHandbook: (section: HandbookSection, id: string) => void;
}) {
  const baseServings = parseBaseServings(entry.recipe.yield);
  const [servings, setServings] = useState(defaultServings || baseServings);
  const [doneSteps, setDoneSteps] = useState<Record<number, boolean>>({});
  const recipeTimers = entry.recipe.timers || [];

  const handbookText = `${entry.title} ${entry.intro} ${entry.recipe.ingredients.join(" ")} ${entry.recipe.steps.join(" ")} ${entry.variants.map((v) => `${v.title} ${v.how}`).join(" ")}`;

  return (
    <>
      <header className="soupHero">
        <div className="soupHeroCopy">
          <p className="kicker">{entry.kicker}</p>
          <h2>{entry.title}</h2>
          <p className="soupFrench">{entry.frenchTitle}</p>
          <p className="hbLead">{entry.subtitle}</p>
          <p className="hbIntro">{entry.intro}</p>
        </div>
        <div className="soupHeroMedia">
          {entry.image ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={withAppVersion(entry.image)} alt={entry.imageAlt || entry.title} />
          ) : (
            <div className="soupPlaceholder soupPlaceholderHero" aria-hidden="true">
              <span className="soupCrown">♛</span>
              <b>{entry.frenchTitle}</b>
              <small>{entry.style} · {entry.category}</small>
            </div>
          )}
          <span className="soupStyleBadge">{entry.style}</span>
        </div>
      </header>

      <div className="soupFacts">
        <div><span className="kicker">Total tid</span><b>{entry.recipe.time}</b></div>
        <div><span className="kicker">Aktiv tid</span><b>{entry.recipe.activeTime}</b></div>
        <div><span className="kicker">Kalorier</span><b>{entry.macros.kcal} kcal / port</b></div>
        <div><span className="kicker">Kärl &amp; Redskap</span><b>{entry.meta.tool}</b></div>
        <div><span className="kicker">Passar till</span><b>{entry.meta.pair}</b></div>
      </div>

      <section className="hbRecipe" aria-label="Recept">
        <div className="hbRecipeHead">
          <div>
            <p className="kicker">GRUNDRECEPT · STEG FÖR STEG</p>
            <h3>Så gör du {entry.title}</h3>
          </div>
          <div className="hbRecipeMeta">
            <div className="hbScale" aria-label="Skala antal portioner">
              <button type="button" onClick={() => setServings((n) => Math.max(1, n - 1))} disabled={servings <= 1} aria-label="Minska portioner">−</button>
              <b>{servings} port</b>
              <button type="button" onClick={() => setServings((n) => Math.min(12, n + 1))} disabled={servings >= 12} aria-label="Öka portioner">+</button>
            </div>
            <span>◷ {entry.recipe.time}</span>
            {entry.recipe.method && <span className="hbMethodTag">✦ {entry.recipe.method}</span>}
          </div>
        </div>
        {servings !== baseServings && (
          <p className="portionNotice">Skalad till {servings} {servings === 1 ? "portion" : "portioner"} (original: {entry.recipe.yield})</p>
        )}
        <div className="hbRecipeCols">
          <div className="hbRecipeIng">
            <h4>Ingredienser</h4>
            <ul>
              {entry.recipe.ingredients.map((item, idx) => {
                const key = `${entry.id}-${idx}`;
                const done = Boolean(checked[key]);
                const scaled = servings === baseServings ? item : scaleIngredientText(item, servings / baseServings);
                return (
                  <li key={key} className={done ? "checked" : ""}>
                    <button type="button" className="ingredientButton" aria-pressed={done} onClick={() => onToggleCheck(key)}>
                      {scaled}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="hbRecipeSteps">
            <h4>Gör så här</h4>
            {recipeTimers.length > 0 && (
              <p className="visualTimerHint">Timern fortsätter på Green även när skärmen är avstängd.</p>
            )}
            <ol>
              {entry.recipe.steps.map((step, idx) => {
                const isDone = Boolean(doneSteps[idx]);
                const stepTimers = recipeTimers.filter((t) => t.step === idx + 1);
                return (
                  <li key={idx} className={isDone ? "stepDone" : ""}>
                    <button
                      type="button"
                      className="stepCheckBtn"
                      aria-pressed={isDone}
                      title={isDone ? "Markera steg som ogjort" : "Markera steg klart"}
                      onClick={() => setDoneSteps((cur) => ({ ...cur, [idx]: !cur[idx] }))}
                    >
                      <i>{isDone ? "✓" : idx + 1}</i>
                    </button>
                    <div className="stepContents">
                      <span>{step}</span>
                      {stepTimers.length > 0 && (
                        <div className="stepControls">
                          {stepTimers.map((timer) => (
                            <StepTimer
                              key={timer.id}
                              recipeId={`soup-${entry.id}`}
                              timer={timer}
                              showLabel={stepTimers.length > 1}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {entry.variants.length > 0 && (
        <section className="soupVariants" aria-label="Varianter på grundsoppan">
          <p className="kicker">VARIERA GRUNDSOPPAN · {entry.variants.length} FÖRSLAG</p>
          <h3>Varianter på {entry.title}</h3>
          <div className="soupVariantGrid">
            {entry.variants.map((v) => (
              <div key={v.title} className="soupVariantCard">
                <div className="soupVariantHead">
                  <h4>{v.title}</h4>
                  <span className="soupVariantTag">{v.tag}</span>
                </div>
                <p className="soupVariantSummary">{v.summary}</p>
                <p className="soupVariantHow"><b>Så gör du:</b> {v.how}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="soupInfoGrid" aria-label="Näringsvärde, allergener och serveringstips">
        <div className="soupInfoCard soupMacrosCard">
          <h4>Näringsvärde</h4>
          <small>PER PORTION · BERÄKNAT</small>
          <div className="soupMacroRows">
            {MACRO_LABELS.map(([key, label, unit]) => (
              <div key={key}>
                <span>{label}</span>
                <b>{entry.macros[key]}{unit}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="soupInfoCard">
          <h4>Allergener</h4>
          {entry.allergens.length > 0 ? (
            <ul className="allergenList">
              {entry.allergens.map((item) => <li key={item}>{item}</li>)}
            </ul>
          ) : (
            <p className="soupNoAllergens">Inga deklarerade allergener i grundreceptet.</p>
          )}
        </div>
        <div className="soupInfoCard">
          <h4>Serveringstips</h4>
          <ul className="soupTipsList">
            {entry.servingTips.map((tip) => <li key={tip}>{tip}</li>)}
          </ul>
        </div>
      </section>

      <div className="hbStorage">
        <div><span className="kicker">Kylskåp</span><b>{entry.storage.fridge}</b></div>
        <div><span className="kicker">Frys</span><b>{entry.storage.freeze}</b></div>
        <div><span className="kicker">Återuppvärmning</span><b>{entry.storage.reheat}</b></div>
      </div>

      <section className="hbPoints">
        <h4>I praktiken</h4>
        <ul>{entry.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
      </section>

      <section className="hbCompare">
        <div className="paper"><p className="kicker">VARDAGENS VÄG</p><h3>À la maison</h3><p>{entry.maison}</p></div>
        <div className="why hbResto"><p className="kicker">FINKROGSKONST</p><h3>Au restaurant</h3><p>{entry.restaurant}</p></div>
      </section>

      <div className="hbNotes">
        <div className="hbWatch"><span className="kicker">Se upp för</span><p>{entry.watchout}</p></div>
        {entry.rescue && <div className="hbRescue"><span className="kicker">Räddning</span><p>{entry.rescue}</p></div>}
      </div>

      <div className="soupHandbookWrap">
        <RecipeHandbookLinks text={handbookText} onOpen={onOpenHandbook} />
      </div>
    </>
  );
}

export default function SoupsView({
  entryId,
  defaultServings = 2,
  onSelectEntry,
  onOpenHandbook,
}: {
  entryId: string | null;
  defaultServings?: number;
  onSelectEntry: (id: string | null) => void;
  onOpenHandbook: (section: HandbookSection, id: string) => void;
}) {
  const [data, setData] = useState<SoupsData | null>(cache);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Alla");
  const [styleFilter, setStyleFilter] = useState<"Alla" | SoupEntry["style"]>("Alla");
  const [viewMode, setViewMode] = useState<"list" | "grid" | "wide">(() => {
    if (typeof window === "undefined") return "grid";
    try {
      const saved = localStorage.getItem("carnet-soups-view");
      return saved === "list" || saved === "wide" ? saved : "grid";
    } catch { return "grid"; }
  });
  const changeViewMode = (mode: "list" | "grid" | "wide") => {
    setViewMode(mode);
    try { localStorage.setItem("carnet-soups-view", mode); } catch { void 0; }
  };
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [pins, setPins] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try { return JSON.parse(localStorage.getItem("carnet-hb-pins") || "{}"); } catch { return {}; }
  });
  const detailRef = useRef<HTMLElement | null>(null);
  const prevEntryIdRef = useRef<string | null>(entryId);

  useEffect(() => {
    let active = true;
    loadSoupsData()
      .then((d) => { if (active) { setData(d); setError(false); } })
      .catch(() => { if (active) setError(true); });
    fetch("api/handbook-pins")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((res) => {
        if (active && res && typeof res.pins === "object") {
          setPins(res.pins);
          try { localStorage.setItem("carnet-hb-pins", JSON.stringify(res.pins)); } catch { void 0; }
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const togglePin = (id: string) => {
    setPins((cur) => {
      const next = { ...cur };
      const pinned = !next[id];
      if (pinned) next[id] = true;
      else delete next[id];
      try { localStorage.setItem("carnet-hb-pins", JSON.stringify(next)); } catch { void 0; }
      fetch("api/handbook-pins", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Carnet-Request": "1" },
        body: JSON.stringify({ entry_id: id, pinned }),
      }).catch(() => {});
      return next;
    });
  };

  const entries = useMemo(() => data?.soups || [], [data]);
  const categories = useMemo(() => ["Alla", "★ Favoriter", ...new Set(entries.map((e) => e.category))], [entries]);
  const selected = useMemo(() => (entryId ? entries.find((e) => e.id === entryId) || null : null), [entries, entryId]);

  const filtered = useMemo(() => {
    const hasQuery = query.trim().length > 0;
    return entries
      .filter((i) => {
        if (category !== "Alla" && (category === "★ Favoriter" ? !pins[i.id] : i.category !== category)) return false;
        if (styleFilter !== "Alla" && i.style !== styleFilter) return false;
        if (!hasQuery) return true;
        const variantText = i.variants.map((v) => `${v.title} ${v.tag} ${v.summary} ${v.how}`).join(" ");
        const hay = `${i.title} ${i.frenchTitle} ${i.subtitle} ${i.kicker} ${i.category} ${i.style} ${i.intro} ${i.recipe.ingredients.join(" ")} ${variantText} ${i.meta.pair} ${i.allergens.join(" ")}`;
        return matchesSearchQuery(hay, query);
      })
      .sort((a, b) => Number(Boolean(pins[b.id])) - Number(Boolean(pins[a.id])));
  }, [entries, category, styleFilter, query, pins]);

  useLayoutEffect(() => {
    const prev = prevEntryIdRef.current;
    prevEntryIdRef.current = entryId;
    if (typeof window === "undefined") return;
    if (!prev && entryId) {
      const el = detailRef.current;
      const top = el ? Math.max(0, el.getBoundingClientRect().top + window.scrollY - 16) : 0;
      if (window.scrollY > top) {
        document.documentElement.scrollTop = top;
        window.scrollTo({ top, left: 0, behavior: "instant" as ScrollBehavior });
      }
    } else if (prev && !entryId) {
      const y = readSoupScroll();
      document.documentElement.scrollTop = y;
      window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [entryId]);

  const openEntry = (id: string) => {
    saveSoupScroll(window.scrollY);
    setChecked({});
    onSelectEntry(id);
  };

  const meta = data?.meta || {
    kicker: "SOPPKÖKET · KLASSIKER & VARIANTER",
    titlePrefix: "Les ",
    titleAccent: "Soupes",
    subtitle: "",
    placeholder: "Sök soppa, råvara eller variant…",
    listTitle: "Standardsoppor från grunden",
  };

  return (
    <>
      {!selected && (
        <section className="homeHero">
          <div className="heroIntro">
            <p className="kicker">{meta.kicker}</p>
            <h1>{meta.titlePrefix}<i>{meta.titleAccent}</i></h1>
            <p className="hbSub">{meta.subtitle}</p>
          </div>
          <div className="searchPanel">
            <label>
              <span>SÖK I LES SOUPES</span>
              <span className="searchInputWrap">
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={meta.placeholder} />
                {query && (
                  <button type="button" className="searchClearBtn" onClick={() => setQuery("")} aria-label="Rensa sökning">×</button>
                )}
              </span>
            </label>
            <div className="hbPills">
              {categories.map((cat) => (
                <button key={cat} type="button" className={category === cat ? "active" : ""} onClick={() => setCategory(cat)}>{cat}</button>
              ))}
            </div>
            <div className="soupStylePills" role="group" aria-label="Filtrera på soppstil">
              <span className="soupStyleLabel">STIL:</span>
              {STYLES.map((st) => (
                <button key={st} type="button" className={styleFilter === st ? "active" : ""} onClick={() => setStyleFilter(st)}>{st}</button>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="latest">
        {error || !data ? (
          <div className="noResults"><b>{error ? "Kunde inte ladda Les Soupes." : "Laddar Les Soupes…"}</b></div>
        ) : selected ? (
          <article className="hbDetail soupDetail" ref={detailRef}>
            <div className="hbBar">
              <button type="button" className="back hbBack" onClick={() => onSelectEntry(null)}>← Tillbaka till Les Soupes</button>
              <button type="button" className={`back hbBack hbPin${pins[selected.id] ? " on" : ""}`} onClick={() => togglePin(selected.id)}>{pins[selected.id] ? "★ Pinnad" : "☆ Pinna favorit"}</button>
            </div>
            <div className="paper hbPaper">
              <SoupDetailBody
                key={`${selected.id}-${defaultServings}`}
                entry={selected}
                defaultServings={defaultServings}
                checked={checked}
                onToggleCheck={(k) => setChecked((c) => ({ ...c, [k]: !c[k] }))}
                onOpenHandbook={onOpenHandbook}
              />
            </div>
          </article>
        ) : (
          <>
            <div className="latestHead">
              <div><p className="kicker">KARTOTEK</p><h2>{meta.listTitle}</h2></div>
              <p>{filtered.length} {filtered.length === 1 ? "soppa" : "soppor"}</p>
            </div>
            <div className="archiveViewToggle" role="group" aria-label="Visa sopporna som">
              <button type="button" aria-pressed={viewMode === "list"} onClick={() => changeViewMode("list")}>☰ Lista</button>
              <button type="button" aria-pressed={viewMode === "grid"} onClick={() => changeViewMode("grid")}>▦ Kort</button>
              <button type="button" aria-pressed={viewMode === "wide"} onClick={() => changeViewMode("wide")}>▭ Breda kort</button>
            </div>
            {filtered.length === 0 ? (
              <div className="noResults"><b>Inga soppor matchade din sökning</b><span>Prova ett annat ord eller rensa filtren.</span></div>
            ) : viewMode === "list" ? (
              <>
                <div className="archiveLabels" aria-hidden="true"><span>Soppa</span><span className="archiveIngredientsLabel">Viktigaste ingredienser</span><span>Tid · kcal</span></div>
                <div className="archiveList">
                  {filtered.map((item, index) => (
                    <div key={item.id} className="archiveRow">
                      <button type="button" className="archiveOpen" onClick={() => openEntry(item.id)} aria-label={`Öppna ${item.title}`} />
                      <span className="archiveNumber">{String(index + 1).padStart(2, "0")}</span>
                      <span className="archiveThumb">
                        {item.image ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={withAppVersion(item.image)} alt="" loading="lazy" />
                        ) : (
                          <span>♛</span>
                        )}
                      </span>
                      <span className="archiveName">
                        <b>{item.title}<em className="baseBadge">{item.style}</em></b>
                        <small>{item.frenchTitle}</small>
                      </span>
                      <span className="archiveIngredients">{item.recipe.ingredients.slice(0, 3).join(" · ")}</span>
                      <span className="archiveTime">◷ {item.recipe.time.split(" (")[0]} · {item.macros.kcal} kcal</span>
                      <button
                        type="button"
                        className={`favoriteButton archiveFavorite${pins[item.id] ? " active" : ""}`}
                        aria-pressed={Boolean(pins[item.id])}
                        aria-label={pins[item.id] ? "Avpinna favorit" : "Pinna favorit"}
                        onClick={() => togglePin(item.id)}
                      >
                        <span aria-hidden="true">{pins[item.id] ? "♥" : "♡"}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className={viewMode === "wide" ? "archiveCardGrid wideCards" : "archiveCardGrid"}>
                {filtered.map((item) => (
                  <article className={viewMode === "wide" ? "archiveCard wideCard" : "archiveCard"} key={item.id}>
                    <button type="button" className="cardOpen" onClick={() => openEntry(item.id)} aria-label={`Öppna ${item.title}`} />
                    <div className="cardImage">
                      {item.image ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={withAppVersion(item.image)} alt="" loading="lazy" decoding="async" />
                      ) : (
                        <div className="cardPlate" aria-hidden="true">
                          <span className="soupCrown">♛</span>
                          <small>{item.category}</small>
                          <b>{item.frenchTitle}</b>
                        </div>
                      )}
                      <span className="cardStylePill">{item.style}</span>
                    </div>
                    <div className="cardCopy">
                      <h3>{item.title}</h3>
                      <p className="cardFrench">{item.frenchTitle}</p>
                      <p className="cardDescription">{item.intro}</p>
                    </div>
                    <div className="cardMeta">
                      <span><span aria-hidden="true">◷</span> {item.recipe.time.split(" (")[0]}</span>
                      <span title="Kalorier per portion">{item.macros.kcal} kcal</span>
                      {viewMode === "wide" && <span>{item.variants.length} varianter</span>}
                      <button
                        type="button"
                        className={`favoriteButton${pins[item.id] ? " active" : ""}`}
                        aria-pressed={Boolean(pins[item.id])}
                        aria-label={pins[item.id] ? "Avpinna favorit" : "Pinna favorit"}
                        onClick={() => togglePin(item.id)}
                      >
                        <span aria-hidden="true">{pins[item.id] ? "♥" : "♡"}</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
