"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { scaleIngredientText } from "./portion-scaling.mjs";
import { quickTimerKey, timerAction, useTimers } from "./timer-store";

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
  storage?: { fridge: string; freeze: string; reheat: string };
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

export function parseActiveMinutes(timeStr?: string): number {
  if (!timeStr) return 10;
  const active = timeStr.split(/\(\s*\+/)[0];
  const h = active.match(/(\d+)\s*tim/);
  const m = active.match(/(\d+)\s*min/);
  if (h) return Number(h[1]) * 60 + (m ? Number(m[1]) : 0);
  if (m) return Number(m[1]);
  return 10;
}

export function parseBaseServings(yieldStr?: string): number {
  if (!yieldStr) return 4;
  const m = yieldStr.match(/(\d+)\s*(?:–\d+\s*)?port/i);
  if (m) return Math.max(1, Number(m[1]));
  return 4;
}

function escapeReg(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
      if (seen.has(id)) continue;
      const re = new RegExp(`(^|[^a-zåäöé])${escapeReg(kw)}`, "i");
      if (!re.test(low)) continue;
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

const ING_DENSITY: [string, number][] = [
  ["Vetemjöl", 60],
  ["Strösocker", 85],
  ["Smör", 95],
  ["Ris (okokt)", 85],
  ["Havregryn", 35],
  ["Kakao", 40],
  ["Salt (fint)", 125],
  ["Flingsalt", 55],
  ["Honung / Sirap", 140],
];

function OvenMeasureTool() {
  const [ovenC, setOvenC] = useState(200);
  const [ingIdx, setIngIdx] = useState(0);
  const [dl, setDl] = useState("2");
  const dlNum = Number.parseFloat(dl.replace(",", ".")) || 0;
  const fanC = Math.max(50, ovenC - 20);
  const fahr = Math.round((ovenC * 9) / 5 + 32);
  const grams = Math.round(dlNum * ING_DENSITY[ingIdx][1]);
  const cups = (dlNum / 2.366).toFixed(2).replace(".", ",");
  return (
    <section className="hbTool" aria-label="Interaktiv mått- och ugnsomvandlare">
      <p className="kicker">INTERAKTIV OMRAKNARE</p>
      <div className="hbToolGrid">
        <div>
          <label>
            <span>Över/undervärme ({ovenC} °C)</span>
            <input type="range" min={80} max={275} step={5} value={ovenC} onChange={(e) => setOvenC(Number(e.target.value))} />
          </label>
          <div className="hbToolOut">
            <span>Varmluft: <b>{fanC} °C</b></span>
            <span>Fahrenheit: <b>{fahr} °F</b></span>
          </div>
        </div>
        <div>
          <div className="hbToolRow">
            <select value={ingIdx} onChange={(e) => setIngIdx(Number(e.target.value))} aria-label="Råvara">
              {ING_DENSITY.map(([name], i) => <option key={name} value={i}>{name}</option>)}
            </select>
            <input type="number" min={0} step={0.5} value={dl} onChange={(e) => setDl(e.target.value)} aria-label="Deciliter" />
            <span>dl</span>
          </div>
          <div className="hbToolOut">
            <span>Vikt: <b>≈ {grams} g</b></span>
            <span>US cups: <b>{cups} cup</b></span>
          </div>
        </div>
      </div>
    </section>
  );
}

const CORE_TEMPS: [string, string, string, string][] = [
  ["Nöt", "Biff / Entrecôte (rare)", "48–50 °C", "52–54 °C"],
  ["Nöt", "Biff / Entrecôte (medium rare)", "52–54 °C", "55–57 °C"],
  ["Nöt", "Oxfilé / Rostbiff (medium)", "57–58 °C", "60 °C"],
  ["Nöt", "Högrev / Brisket (långkok)", "92–95 °C", "Trådig & mör"],
  ["Fläsk", "Fläskfilé / Kotlett (saftig)", "62–64 °C", "65–67 °C"],
  ["Fläsk", "Karré (helstekt)", "68–70 °C", "72 °C"],
  ["Fläsk", "Pulled pork / Lägg", "93–96 °C", "Faller isär"],
  ["Fågel", "Kycklingbröst", "66–68 °C", "70 °C"],
  ["Fågel", "Kycklinglår / Klubba", "78–82 °C", "82–85 °C"],
  ["Fågel", "Ankbröst (rosa)", "54–56 °C", "58 °C"],
  ["Fisk", "Lax / Röding (krämig kärna)", "44–46 °C", "48 °C"],
  ["Fisk", "Torsk / Skrei (skivig)", "48–50 °C", "52 °C"],
  ["Fisk", "Gös / Hälleflundra", "50–52 °C", "54 °C"],
  ["Lamm", "Lammracks / Filé (rosa)", "53–55 °C", "57–58 °C"],
  ["Vilt", "Hjort / Rådjur (rosa)", "52–54 °C", "56–58 °C"],
];

function CoreTempTool() {
  const [group, setGroup] = useState("Alla");
  const groups = ["Alla", "Nöt", "Fläsk", "Fågel", "Fisk", "Lamm", "Vilt"];
  const rows = group === "Alla" ? CORE_TEMPS : CORE_TEMPS.filter((r) => r[0] === group);
  return (
    <section className="hbTool" aria-label="Interaktiv innertemperaturtabell">
      <p className="kicker">SNABBTABELL · TA AV VS. EFTER VILA</p>
      <div className="hbToolChips">
        {groups.map((g) => (
          <button key={g} type="button" className={group === g ? "active" : ""} onClick={() => setGroup(g)}>{g}</button>
        ))}
      </div>
      <div className="hbTempTable">
        <div className="hbTempHead"><span>Detalj</span><span>Ta av vid</span><span>Efter vila</span></div>
        {rows.map(([, cut, pull, rest]) => (
          <div key={cut} className="hbTempRow"><b>{cut}</b><span>{pull}</span><span>{rest}</span></div>
        ))}
      </div>
    </section>
  );
}

const FLAVOR_COMPASS: [string, string, string, string][] = [
  ["Torsk", "Brynt smör, dill, kapris, pepparrot, gröna ärter, potatispuré", "Brynt smör + ljus miso + rostade hasselnötter, eller yuzu-kosho", "Syra (citron/beurre blanc) + sälta (rimning) + något krispigt"],
  ["Lax", "Dill, citron, fänkål, gurka, färskpotatis, gräslök", "Ponzu + sesam + ingefära, eller fänkål + blodapelsin + timjan", "Frisk syra eller hetta som lättar upp det höga fettet"],
  ["Ankbröst", "Apelsin, körsbär, timjan, rödvin, rotselleri, fikon", "Körsbär + grönpeppar + lagrad balsamvinäger, eller hoisin + stjärnanis", "Skarp fruktsyra & krispigt utstekt fett (rispa skinnet)"],
  ["Entrecôte / Biff", "Vitlök, timjan, rosmarin, schalottenlök, dragon, svartpeppar", "Kaffe- eller anchochili-rub + märgsmör, eller chimichurri + brynt smör", "Rejäl Maillard-yta + 7 min vila + flingsalt precis vid skärning"],
  ["Kyckling", "Citron, dragon, vitlök, smör, salvia, skogssvamp", "Citron + za’atar + tahini, eller brynt smör + torkad karljohan", "Krispigt skinn + syra i skyn + aromatiska örter"],
  ["Lamm", "Rosmarin, vitlök, mynta, aubergine, citron, getost", "Harissa + granatäpple + yoghurt, eller svart vitlök + ansjovissmör", "Örtfräschör eller kryddvärme som balanserar lammets sötma"],
  ["Fänkål", "Citron, apelsin, dill, fisk, vitlök, olivolja", "Pernod/pastis + saffran, eller tunt hyvlad rå fänkål + pecorino", "Tunn skivning + iskallt vatten för max krisp eller långsam karamellisering"],
  ["Kantarell / Svamp", "Smör, schalottenlök, timjan, grädde, persilja, cognac", "Brynt smör + sherryvinäger + soja, eller tryffel + parmesan", "Stek torrt först så vätskan kokar bort, avsluta med en droppe vinäger"],
  ["Blomkål", "Smör, muskot, ost (Gruyère), mandel, citron", "Brynt smör + tahini + granatäpple, eller curry + rostad kokos", "Hård rostning (225 °C) för nötig sötma + frisk syra efter ugnen"],
  ["Tomat", "Basilika, vitlök, olivolja, oregano, mozzarella, schalottenlök", "Jordgubbe + svartpeppar + lagrad balsamvinäger, eller miso + dashi", "En gnutta socker/honung + flingsalt som väcker fruktsockret"],
];

function FlavorCompassTool() {
  const [idx, setIdx] = useState(0);
  const [name, classic, fine, balance] = FLAVOR_COMPASS[idx];
  return (
    <section className="hbTool" aria-label="Interaktiv smakkompass">
      <p className="kicker">INTERAKTIV SMAKKOMPASS · VÄLJ RÅVARA</p>
      <div className="hbToolChips">
        {FLAVOR_COMPASS.map(([label], i) => (
          <button key={label} type="button" className={idx === i ? "active" : ""} onClick={() => setIdx(i)}>{label}</button>
        ))}
      </div>
      <div className="hbCompassCard">
        <div><span className="kicker">Klassisk parning ({name})</span><p>{classic}</p></div>
        <div><span className="kicker">Finkrog &amp; överraskning</span><p>{fine}</p></div>
        <div><span className="kicker">Balansnyckeln</span><p>{balance}</p></div>
      </div>
    </section>
  );
}

function HandbookEntryBody({
  entry,
  checked,
  onToggleCheck,
}: {
  entry: HandbookEntry;
  checked: Record<string, boolean>;
  onToggleCheck: (key: string) => void;
}) {
  const baseServings = parseBaseServings(entry.recipe?.yield);
  const [servings, setServings] = useState(baseServings);
  const timerStore = useTimers();
  const activeMins = entry.recipe ? parseActiveMinutes(entry.recipe.time) : 0;

  function startSauceTimer() {
    if (!entry.recipe || activeMins <= 0) return;
    const key = quickTimerKey(entry.title, activeMins);
    const existing = timerStore.view?.timers.find((t) => t.key === key);
    void timerAction(key, "start", existing?.revision ?? 0);
  }

  return (
    <>
      <header className="hbHead">
        <p className="kicker">{entry.kicker}</p>
        <h2>{entry.title}</h2>
        <p className="hbLead">{entry.subtitle}</p>
        <p className="hbIntro">{entry.intro}</p>
      </header>
      <div className="hbFacts">
        <div><span className="kicker">Temperatur / Tid</span><b>{entry.meta.temp}</b></div>
        <div><span className="kicker">Kärl &amp; Redskap</span><b>{entry.meta.tool}</b></div>
        <div><span className="kicker">Passar till</span><b>{entry.meta.pair}</b></div>
      </div>

      {entry.id === "matt-ugn-omvandlingar" && <OvenMeasureTool />}
      {entry.id === "innertemperaturer" && <CoreTempTool />}
      {entry.id === "smakkompassen-lharmonie" && <FlavorCompassTool />}

      {entry.recipe && (
        <section className="hbRecipe" aria-label="Recept">
          <div className="hbRecipeHead">
            <div>
              <p className="kicker">RECEPT · STEG FÖR STEG</p>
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
              {timerStore.online && activeMins > 0 && (
                <button type="button" className="hbTimerBtn" onClick={startSauceTimer}>◷ Starta {activeMins} min timer</button>
              )}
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
              <ol>
                {entry.recipe.steps.map((step, idx) => (
                  <li key={idx}><i>{idx + 1}</i><span>{step}</span></li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      )}

      {entry.storage && (
        <div className="hbStorage">
          <div><span className="kicker">Kylskåp</span><b>{entry.storage.fridge}</b></div>
          <div><span className="kicker">Frys</span><b>{entry.storage.freeze}</b></div>
          <div><span className="kicker">Återuppvärmning</span><b>{entry.storage.reheat}</b></div>
        </div>
      )}

      <section className="hbPoints">
        <h4>I praktiken</h4>
        <ul>{entry.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
      </section>
      {entry.illustrations?.length ? (
        <section className={`hbGallery${entry.illustrations.length === 1 ? " single" : ""}`}>
          {entry.illustrations.map((pic, i) => (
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
        <div className="paper"><p className="kicker">VARDAGENS VÄG</p><h3>À la maison</h3><p>{entry.maison}</p></div>
        <div className="why hbResto"><p className="kicker">FINKROGSKONST</p><h3>Au restaurant</h3><p>{entry.restaurant}</p></div>
      </section>
      <div className="hbNotes">
        <div className="hbWatch"><span className="kicker">Se upp för</span><p>{entry.watchout}</p></div>
        {entry.rescue && <div className="hbRescue"><span className="kicker">Räddning</span><p>{entry.rescue}</p></div>}
      </div>
    </>
  );
}

export function HandbookDrawer({
  section,
  entryId,
  onClose,
  onOpenFull,
}: {
  section: HandbookSection;
  entryId: string;
  onClose: () => void;
  onOpenFull: (section: HandbookSection, id: string) => void;
}) {
  const [data, setData] = useState<HandbookData | null>(cache);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    loadHandbookData().then((d) => { if (active) setData(d); }).catch(() => {});
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { active = false; document.removeEventListener("keydown", onKey); };
  }, [onClose]);

  const entry = data?.[section]?.find((e) => e.id === entryId) || null;
  return (
    <div className="hbDrawerBackdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} role="presentation">
      <div className="hbDrawer" role="dialog" aria-modal="true" aria-label={entry?.title || "Handbok"}>
        <div className="hbDrawerBar">
          <button type="button" onClick={onClose}>✕ Stäng</button>
          <button type="button" onClick={() => onOpenFull(section, entryId)}>Öppna i full vy →</button>
        </div>
        <div className="hbDrawerBody">
          {entry ? (
            <HandbookEntryBody
              key={entry.id}
              entry={entry}
              checked={checked}
              onToggleCheck={(k) => setChecked((c) => ({ ...c, [k]: !c[k] }))}
            />
          ) : (
            <p>Laddar handboksartikel…</p>
          )}
        </div>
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

  const [heroKicker, heroPrefix, heroAccent, heroSub, placeholder, listTitle] = data?.meta?.[section] || ["", "", "", "", "", ""];
  const entries = useMemo(() => data?.[section] || [], [data, section]);
  const categories = useMemo(() => ["Alla", "★ Favoriter", ...new Set(entries.map((e) => e.category))], [entries]);
  const selected = useMemo(() => (entryId ? entries.find((e) => e.id === entryId) || null : null), [entries, entryId]);
  const filtered = useMemo(() => {
    const tokens = query.toLocaleLowerCase("sv").trim().split(/\s+/).filter(Boolean);
    return entries
      .filter((i) => {
        if (category !== "Alla" && (category === "★ Favoriter" ? !pins[i.id] : i.category !== category)) return false;
        if (!tokens.length) return true;
        const hay = `${i.title} ${i.subtitle} ${i.kicker} ${i.category} ${i.intro} ${i.points.join(" ")} ${i.maison} ${i.restaurant} ${i.watchout} ${i.rescue || ""} ${i.meta.pair} ${(i.recipe?.ingredients || []).join(" ")}`.toLocaleLowerCase("sv");
        return tokens.every((t) => hay.includes(t));
      })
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
            <HandbookEntryBody
              key={selected.id}
              entry={selected}
              checked={checked}
              onToggleCheck={(k) => setChecked((c) => ({ ...c, [k]: !c[k] }))}
            />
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
