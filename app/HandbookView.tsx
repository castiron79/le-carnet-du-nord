"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { scaleIngredientText } from "./portion-scaling.mjs";
import { matchesCrossLinkKeyword, matchesSearchQuery } from "./search-utils.mjs";
import StepTimer from "./StepTimer";
import type { StepTimerDefinition } from "./step-timers.mjs";

export type HandbookSection = "savoir" | "sauces";

export type SauceRecipe = {
  yield: string;
  time: string;
  method?: string;
  ingredients: string[];
  steps: string[];
  timers?: StepTimerDefinition[];
};

export type HandbookMacros = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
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
  macros?: HandbookMacros;
  allergens?: string[];
  image?: string;
  imageAlt?: string;
  storage?: { fridge: string; freeze: string; reheat: string };
  recipe?: SauceRecipe;
  illustrations?: { file: string; verdict?: "right" | "wrong"; alt: string; caption: string }[];
  tables?: { title: string; columns: string[]; rows: string[][] }[];
  substitutions?: [string, string, string, string][];
  meta: { temp: string; tool: string; pair: string };
};

type HandbookData = {
  savoir: HandbookEntry[];
  sauces: HandbookEntry[];
  meta?: Record<HandbookSection, string[]>;
  links?: [string, HandbookSection, string, string][];
};

const APP_VERSION = (import.meta as { env?: { VITE_APP_VERSION?: string } }).env?.VITE_APP_VERSION || "";

function withAppVersion(url: string): string {
  return APP_VERSION ? `${url}${url.includes("?") ? "&" : "?"}v=${encodeURIComponent(APP_VERSION)}` : url;
}

let cache: HandbookData | null = null;
let inflight: Promise<HandbookData> | null = null;
const sectionScrollStore = new Map<HandbookSection, number>();

function saveSectionScroll(section: HandbookSection, y: number) {
  sectionScrollStore.set(section, y);
}

function readSectionScroll(section: HandbookSection): number {
  return sectionScrollStore.get(section) || 0;
}

export function loadHandbookData(): Promise<HandbookData> {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetch(withAppVersion("handbook-data.json"), { cache: "no-store" })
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
  if (!yieldStr) return 2;
  const m = yieldStr.match(/(\d+)\s*(?:–\d+\s*)?port/i);
  if (m) return Math.max(1, Number(m[1]));
  return 2;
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
    const seen = new Set<string>();
    const out: [HandbookSection, string, string][] = [];
    for (const [kw, sec, id, label] of links) {
      if (seen.has(id)) continue;
      if (id === "dillsas-till-kott" && seen.has("kall-dillsas")) continue;
      if (!matchesCrossLinkKeyword(text, kw)) continue;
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

type MeasureUnit = {
  id: string;
  label: string;
  short: string;
  kind: "vol" | "weight";
  /** ml for volume units, grams for weight units */
  factor: number;
};

const MEASURE_UNITS: MeasureUnit[] = [
  { id: "dl", label: "Deciliter (dl)", short: "dl", kind: "vol", factor: 100 },
  { id: "msk", label: "Matsked (msk)", short: "msk", kind: "vol", factor: 15 },
  { id: "tsk", label: "Tesked (tsk)", short: "tsk", kind: "vol", factor: 5 },
  { id: "krm", label: "Kryddmått (krm)", short: "krm", kind: "vol", factor: 1 },
  { id: "ml", label: "Milliliter (ml)", short: "ml", kind: "vol", factor: 1 },
  { id: "l", label: "Liter (l)", short: "l", kind: "vol", factor: 1000 },
  { id: "cup", label: "US cup", short: "US cup", kind: "vol", factor: 236.588 },
  { id: "tbsp", label: "US tbsp", short: "US tbsp", kind: "vol", factor: 14.787 },
  { id: "tsp", label: "US tsp", short: "US tsp", kind: "vol", factor: 4.929 },
  { id: "floz", label: "US fl oz", short: "fl oz", kind: "vol", factor: 29.5735 },
  { id: "g", label: "Gram (g)", short: "g", kind: "weight", factor: 1 },
  { id: "kg", label: "Kilogram (kg)", short: "kg", kind: "weight", factor: 1000 },
  { id: "oz", label: "Ounce (oz)", short: "oz", kind: "weight", factor: 28.3495 },
  { id: "lb", label: "Pound (lb)", short: "lb", kind: "weight", factor: 453.592 },
];

const ING_DENSITY: [string, number][] = [
  ["Vetemjöl", 60],
  ["Grahamsmjöl / fullkornsmjöl", 60],
  ["Rågmjöl", 55],
  ["Mandelmjöl", 50],
  ["Maizena / potatismjöl", 65],
  ["Ströbröd", 50],
  ["Panko", 30],
  ["Havregryn", 35],
  ["Strösocker", 85],
  ["Florsocker", 60],
  ["Farinsocker / muscovado", 75],
  ["Honung / sirap", 140],
  ["Kakao", 40],
  ["Kokosflingor", 35],
  ["Smör", 95],
  ["Matolja / olivolja", 90],
  ["Vatten / mjölk / buljong", 100],
  ["Vispgrädde / crème fraîche", 100],
  ["Yoghurt / gräddfil", 105],
  ["Riven hårdost", 40],
  ["Salt (fint bordssalt)", 125],
  ["Flingsalt", 55],
  ["Bakpulver / bikarbonat", 90],
  ["Ris (okokt)", 85],
  ["Quinoa / bulgur / couscous", 80],
  ["Torkade linser (röda/gröna)", 85],
  ["Mandel / hasselnötter (hela)", 65],
  ["Russin / torkad frukt", 65],
];

function formatMeasure(value: number): string {
  if (!Number.isFinite(value) || value === 0) return "0";
  const abs = Math.abs(value);
  let raw: string;
  if (abs >= 100) raw = String(Math.round(value));
  else if (abs >= 10) raw = value.toFixed(1).replace(/\.0$/, "");
  else raw = value.toFixed(2).replace(/\.?0+$/, "");
  const [intPart, decPart] = raw.split(".");
  const spacedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  return decPart ? `${spacedInt},${decPart}` : spacedInt;
}

export function convertMeasure(
  amount: number,
  fromId: string,
  toId: string,
  gramsPerDl: number,
): number {
  const from = MEASURE_UNITS.find((u) => u.id === fromId) || MEASURE_UNITS[0];
  const to = MEASURE_UNITS.find((u) => u.id === toId) || MEASURE_UNITS[10];
  if (from.kind === to.kind) {
    return (amount * from.factor) / to.factor;
  }
  const gPerMl = gramsPerDl / 100;
  if (from.kind === "vol" && to.kind === "weight") {
    return (amount * from.factor * gPerMl) / to.factor;
  }
  return (amount * from.factor) / (gPerMl * to.factor);
}

const OVEN_PRESETS = [150, 175, 200, 225, 250];

function OvenMeasureTool() {
  const [ovenC, setOvenC] = useState(200);
  const [ingIdx, setIngIdx] = useState(0);
  const [amount, setAmount] = useState("1");
  const [fromId, setFromId] = useState("dl");
  const [toId, setToId] = useState("g");

  const parsedAmount = Math.max(0, Number.parseFloat(amount.replace(",", ".")) || 0);
  const fromUnit = MEASURE_UNITS.find((u) => u.id === fromId) || MEASURE_UNITS[0];
  const toUnit = MEASURE_UNITS.find((u) => u.id === toId) || MEASURE_UNITS[10];
  const [ingName, gramsPerDl] = ING_DENSITY[ingIdx] || ING_DENSITY[0];
  const needsIngredient = fromUnit.kind !== toUnit.kind;
  const result = convertMeasure(parsedAmount, fromId, toId, gramsPerDl);

  const fanC = Math.max(50, ovenC - 20);
  const fahr = Math.round((ovenC * 9) / 5 + 32);
  const volUnits = MEASURE_UNITS.filter((u) => u.kind === "vol");
  const weightUnits = MEASURE_UNITS.filter((u) => u.kind === "weight");

  const swapUnits = () => {
    setFromId(toId);
    setToId(fromId);
  };

  return (
    <section className="hbTool" aria-label="Interaktiv mått- och ugnsomvandlare">
      <p className="kicker">INTERAKTIV OMRÄKNARE</p>
      <div className="hbToolGrid">
        <div>
          <span className="hbToolTitle">Mått &amp; vikt</span>
          <div className="hbToolRow hbToolConvertRow">
            <input
              type="number"
              min={0}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-label="Mängd"
            />
            <select value={fromId} onChange={(e) => setFromId(e.target.value)} aria-label="Från enhet">
              <optgroup label="Volym">
                {volUnits.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
              </optgroup>
              <optgroup label="Vikt">
                {weightUnits.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
              </optgroup>
            </select>
            <button type="button" className="hbSwapBtn" onClick={swapUnits} aria-label="Byt från- och till-enhet" title="Byt riktning">⇄</button>
            <select value={toId} onChange={(e) => setToId(e.target.value)} aria-label="Till enhet">
              <optgroup label="Vikt">
                {weightUnits.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
              </optgroup>
              <optgroup label="Volym">
                {volUnits.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
              </optgroup>
            </select>
          </div>
          <label className={`hbToolIngLabel${needsIngredient ? "" : " muted"}`}>
            <span>Råvara {needsIngredient ? `(${gramsPerDl} g / dl)` : "(används vid volym ↔ vikt)"}</span>
            <select value={ingIdx} onChange={(e) => setIngIdx(Number(e.target.value))} aria-label="Råvara">
              {ING_DENSITY.map(([name, gdl], i) => <option key={name} value={i}>{name} ({gdl} g/dl)</option>)}
            </select>
          </label>
          <div className="hbToolOut hbToolResult">
            <span>
              {formatMeasure(parsedAmount)} {fromUnit.short}{needsIngredient ? ` ${ingName.toLocaleLowerCase("sv")}` : ""} {needsIngredient ? "≈" : "="}{" "}
              <b>{formatMeasure(result)} {toUnit.short}</b>
            </span>
          </div>
        </div>
        <div>
          <label>
            <span>Ugn · över/undervärme ({ovenC} °C)</span>
            <input type="range" min={80} max={275} step={5} value={ovenC} onChange={(e) => setOvenC(Number(e.target.value))} />
          </label>
          <div className="hbToolChips" aria-label="Snabbval ugnstemperatur">
            {OVEN_PRESETS.map((t) => (
              <button key={t} type="button" className={ovenC === t ? "active" : ""} onClick={() => setOvenC(t)}>{t} °C</button>
            ))}
          </div>
          <div className="hbToolOut">
            <span>Varmluft: <b>{fanC} °C</b></span>
            <span>Fahrenheit: <b>{fahr} °F</b></span>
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

function SubstitutionTool({ items }: { items: [string, string, string, string][] }) {
  const [group, setGroup] = useState("Alla");
  const [search, setSearch] = useState("");
  const groups = useMemo(() => ["Alla", ...new Set(items.map((r) => r[0]))], [items]);
  const rows = items.filter(([cat, missing, replace, note]) => {
    if (group !== "Alla" && cat !== group) return false;
    if (!search.trim()) return true;
    return matchesSearchQuery(`${cat} ${missing} ${replace} ${note}`, search);
  });

  return (
    <section className="hbTool" aria-label="Sökbar substitutguide">
      <p className="kicker">SÖKBAR SUBSTITUTGUIDE · SLUT HEMMA?</p>
      <div className="hbSubSearch">
        <span className="searchInputWrap">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Sök råvara, t.ex. crème fraîche, vitt vin, fisksås, timjan…"
            aria-label="Sök råvara att byta ut"
          />
          {search && (
            <button type="button" className="searchClearBtn" onClick={() => setSearch("")} aria-label="Rensa sökning">×</button>
          )}
        </span>
      </div>
      <div className="hbToolChips">
        {groups.map((g) => (
          <button key={g} type="button" className={group === g ? "active" : ""} onClick={() => setGroup(g)}>{g}</button>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="noResults"><b>Ingen direkt träff på ”{search}”</b><span>Prova en annan råvara eller byt kategori ovan.</span></div>
      ) : (
        <div className="hbTempTable hbSubTable">
          <div className="hbTempHead hbSubHead"><span>Slut på</span><span>Byt ut mot</span><span>Tänk på</span></div>
          {rows.map(([, missing, replace, note]) => (
            <div key={missing} className="hbTempRow hbSubRow">
              <b>{missing}</b>
              <span>{replace}</span>
              <span className="hbSubNote">{note}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function HandbookEntryBody({
  entry,
  defaultServings,
  checked,
  onToggleCheck,
}: {
  entry: HandbookEntry;
  defaultServings?: number;
  checked: Record<string, boolean>;
  onToggleCheck: (key: string) => void;
}) {
  const baseServings = parseBaseServings(entry.recipe?.yield);
  const [servings, setServings] = useState(defaultServings || baseServings);
  const recipeTimers = entry.recipe?.timers || [];

  return (
    <>
      {entry.image ? (
        <header className="soupHero">
          <div className="soupHeroCopy">
            <p className="kicker">{entry.kicker}</p>
            <h2>{entry.title}</h2>
            <p className="hbLead">{entry.subtitle}</p>
            <p className="hbIntro">{entry.intro}</p>
          </div>
          <div className="soupHeroMedia">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={withAppVersion(entry.image)} alt={entry.imageAlt || entry.title} />
            {entry.recipe?.method && <span className="soupStyleBadge">{entry.recipe.method}</span>}
          </div>
        </header>
      ) : (
        <header className="hbHead">
          <p className="kicker">{entry.kicker}</p>
          <h2>{entry.title}</h2>
          <p className="hbLead">{entry.subtitle}</p>
          <p className="hbIntro">{entry.intro}</p>
        </header>
      )}
      <div className="hbFacts">
        <div><span className="kicker">Temperatur / Tid</span><b>{entry.meta.temp}</b></div>
        <div><span className="kicker">Kärl &amp; Redskap</span><b>{entry.meta.tool}</b></div>
        <div><span className="kicker">Passar till</span><b>{entry.meta.pair}</b></div>
      </div>

      {entry.id === "matt-ugn-omvandlingar" && <OvenMeasureTool />}
      {entry.id === "innertemperaturer" && <CoreTempTool />}
      {entry.id === "smakkompassen-lharmonie" && <FlavorCompassTool />}
      {entry.substitutions?.length ? <SubstitutionTool items={entry.substitutions} /> : null}

      {entry.tables?.length ? (
        <section className="hbTables" aria-label="Referenstabeller">
          {entry.tables.map((tbl) => (
            <div key={tbl.title} className="hbTableBlock">
              <h4>{tbl.title}</h4>
              <div className="hbTableWrap">
                <table className="hbTable">
                  <thead>
                    <tr>
                      {tbl.columns.map((col) => <th key={col} scope="col">{col}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {tbl.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (cIdx === 0 ? <th key={cIdx} scope="row">{cell}</th> : <td key={cIdx}>{cell}</td>))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>
      ) : null}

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
                  const stepTimers = recipeTimers.filter((t) => t.step === idx + 1);
                  return (
                    <li key={idx}>
                      <i>{idx + 1}</i>
                      <div className="stepContents">
                        <span>{step}</span>
                        {stepTimers.length > 0 && (
                          <div className="stepControls">
                            {stepTimers.map((timer) => (
                              <StepTimer
                                key={timer.id}
                                recipeId={`sauce-${entry.id}`}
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
      )}

      {entry.macros && (
        <section className="soupInfoGrid sauceInfoGrid" aria-label="Näringsvärde och allergener">
          <div className="soupInfoCard soupMacrosCard">
            <h4>Näringsvärde</h4>
            <small>PER PORTION · BERÄKNAT</small>
            <div className="soupMacroRows">
              <div><span>Kalorier</span><b>{entry.macros.kcal} kcal</b></div>
              <div><span>Protein</span><b>{entry.macros.protein} g</b></div>
              <div><span>Kolhydrater</span><b>{entry.macros.carbs} g</b></div>
              <div><span>Fett</span><b>{entry.macros.fat} g</b></div>
              <div><span>Fiber</span><b>{entry.macros.fiber} g</b></div>
            </div>
          </div>
          <div className="soupInfoCard">
            <h4>Allergener</h4>
            {entry.allergens && entry.allergens.length > 0 ? (
              <ul className="allergenList">
                {entry.allergens.map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : (
              <p className="soupNoAllergens">Inga deklarerade allergener i grundreceptet.</p>
            )}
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
              <img src={withAppVersion(pic.file)} alt={pic.alt} loading="lazy" />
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
  defaultServings = 2,
  onClose,
  onOpenFull,
}: {
  section: HandbookSection;
  entryId: string;
  defaultServings?: number;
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
              key={`${entry.id}-${defaultServings}`}
              entry={entry}
              defaultServings={defaultServings}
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
  defaultServings = 2,
  onSelectEntry,
}: {
  section: HandbookSection;
  entryId: string | null;
  defaultServings?: number;
  onSelectEntry: (id: string | null) => void;
}) {
  const [data, setData] = useState<HandbookData | null>(cache);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Alla");
  const [sauceView, setSauceView] = useState<"list" | "grid" | "wide">(() => {
    if (typeof window === "undefined") return "grid";
    try {
      const saved = localStorage.getItem("carnet-sauces-view");
      return saved === "list" || saved === "wide" ? saved : "grid";
    } catch { return "grid"; }
  });
  const changeSauceView = (mode: "list" | "grid" | "wide") => {
    setSauceView(mode);
    try { localStorage.setItem("carnet-sauces-view", mode); } catch { void 0; }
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
    const hasQuery = query.trim().length > 0;
    return entries
      .filter((i) => {
        if (category !== "Alla" && (category === "★ Favoriter" ? !pins[i.id] : i.category !== category)) return false;
        if (!hasQuery) return true;
        const tableText = (i.tables || []).map((t) => `${t.title} ${t.columns.join(" ")} ${t.rows.flat().join(" ")}`).join(" ");
        const subText = (i.substitutions || []).flat().join(" ");
        const hay = `${i.title} ${i.subtitle} ${i.kicker} ${i.category} ${i.intro} ${i.points.join(" ")} ${tableText} ${subText} ${i.maison} ${i.restaurant} ${i.watchout} ${i.rescue || ""} ${i.meta.pair} ${(i.recipe?.ingredients || []).join(" ")}`;
        return matchesSearchQuery(hay, query);
      })
      .sort((a, b) => Number(Boolean(pins[b.id])) - Number(Boolean(pins[a.id])));
  }, [entries, category, query, pins]);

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
      const y = readSectionScroll(section);
      document.documentElement.scrollTop = y;
      window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [entryId, section]);

  const openEntry = (id: string) => {
    saveSectionScroll(section, window.scrollY);
    setChecked({});
    onSelectEntry(id);
  };

  const closeEntry = () => {
    onSelectEntry(null);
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
            <span className="searchInputWrap">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} />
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
              key={`${selected.id}-${defaultServings}`}
              entry={selected}
              defaultServings={defaultServings}
              checked={checked}
              onToggleCheck={(k) => setChecked((c) => ({ ...c, [k]: !c[k] }))}
            />
          </div>
        </article>
      ) : (
        <>
          <div className="latestHead">
            <div><p className="kicker">KARTOTEK</p><h2>{listTitle}</h2></div>
            <p>{filtered.length} {section === "sauces" ? (filtered.length === 1 ? "sås" : "såser") : (filtered.length === 1 ? "post" : "poster")}</p>
          </div>
          {section === "sauces" && (
            <div className="archiveViewToggle" role="group" aria-label="Visa såserna som">
              <button type="button" aria-pressed={sauceView === "list"} onClick={() => changeSauceView("list")}>☰ Lista</button>
              <button type="button" aria-pressed={sauceView === "grid"} onClick={() => changeSauceView("grid")}>▦ Kort</button>
              <button type="button" aria-pressed={sauceView === "wide"} onClick={() => changeSauceView("wide")}>▭ Breda kort</button>
            </div>
          )}
          {filtered.length === 0 ? (
            <div className="noResults"><b>Inga poster matchade din sökning</b><span>Prova ett annat ord eller rensa filtret.</span></div>
          ) : section === "sauces" && sauceView === "list" ? (
            <>
              <div className="archiveLabels" aria-hidden="true"><span>Sås</span><span className="archiveIngredientsLabel">Viktigaste ingredienser</span><span>Tid · kcal</span></div>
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
                      <b>{item.title}{item.recipe?.method && <em className="baseBadge">{item.recipe.method}</em>}</b>
                      <small>{item.category}</small>
                    </span>
                    <span className="archiveIngredients">{(item.recipe?.ingredients || []).slice(0, 3).join(" · ")}</span>
                    <span className="archiveTime">◷ {(item.recipe?.time || "").split(" (")[0]}{item.macros ? ` · ${item.macros.kcal} kcal` : ""}</span>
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
          ) : section === "sauces" ? (
            <div className={sauceView === "wide" ? "archiveCardGrid wideCards" : "archiveCardGrid"}>
              {filtered.map((item) => (
                <article className={sauceView === "wide" ? "archiveCard wideCard" : "archiveCard"} key={item.id}>
                  <button type="button" className="cardOpen" onClick={() => openEntry(item.id)} aria-label={`Öppna ${item.title}`} />
                  <div className="cardImage">
                    {item.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={withAppVersion(item.image)} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <div className="cardPlate" aria-hidden="true">
                        <span className="soupCrown">♛</span>
                        <small>{item.category}</small>
                        <b>{item.title}</b>
                      </div>
                    )}
                    {item.recipe?.method && <span className="cardStylePill">{item.recipe.method}</span>}
                  </div>
                  <div className="cardCopy">
                    <h3>{item.title}</h3>
                    <p className="cardFrench">{item.subtitle}</p>
                    <p className="cardDescription">{item.intro}</p>
                  </div>
                  <div className="cardMeta">
                    {item.recipe?.time && <span><span aria-hidden="true">◷</span> {item.recipe.time.split(" (")[0]}</span>}
                    {item.macros && <span title="Kalorier per portion">{item.macros.kcal} kcal</span>}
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
