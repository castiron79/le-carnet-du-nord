"use client";

import { useEffect, useMemo, useState } from "react";
import { loadHandbookData, parseActiveMinutes, parseBaseServings, type HandbookEntry, type HandbookSection } from "./HandbookView";
import { scaleIngredientText } from "./portion-scaling.mjs";
import { matchesSearchQuery } from "./search-utils.mjs";
import { quickTimerKey, timerAction, useTimers } from "./timer-store";

export type AtelierPart = {
  id: string;
  name: string;
  sub: string;
  minutes: number;
  temp?: string;
  ovenTemp?: number;
  restMinutes?: number;
  serveImmediately?: boolean;
  tool: string;
  pairHints?: string[];
  savoirIds?: string[];
  ingredients: [number, string, string][];
  steps: string[];
};

type AtelierData = {
  proteins: AtelierPart[];
  carbs: AtelierPart[];
  vegetables: AtelierPart[];
};

const EXCLUDED_SAUCE_CATS = new Set(["Efterrättssåser"]);
const EXCLUDED_SAUCE_IDS = new Set(["gastrique"]);

const APP_VERSION = (import.meta as { env?: { VITE_APP_VERSION?: string } }).env?.VITE_APP_VERSION || "";

let atelierCache: AtelierData | null = null;
let atelierInflight: Promise<AtelierData> | null = null;

export function loadAtelier(): Promise<AtelierData> {
  if (atelierCache) return Promise.resolve(atelierCache);
  if (!atelierInflight) {
    const url = APP_VERSION ? `atelier-data.json?v=${encodeURIComponent(APP_VERSION)}` : "atelier-data.json";
    atelierInflight = fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<AtelierData>) : Promise.reject()))
      .then((d) => (atelierCache = d))
      .catch((e) => { atelierInflight = null; throw e; });
  }
  return atelierInflight;
}

function fmtQty(amount: number, servings: number): string {
  const val = (amount * servings) / 4;
  if (val >= 100) return String(Math.round(val / 5) * 5);
  if (val >= 10) return String(Math.round(val));
  const rounded = Math.round(val * 4) / 4;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(".", ",");
}

function formatPartTitle(name: string, role: string): string {
  if (role === "Sås" && /^[A-ZÅÄÖÉ][a-zåäöé]+\s+[A-ZÅÄÖÉ]/.test(name)) return name;
  return name.charAt(0).toLocaleLowerCase("sv") + name.slice(1);
}

export default function AtelierView({
  initialSelection,
  onSelectionChange,
  onOpenHandbook,
}: {
  initialSelection?: { p?: string; c?: string; v?: string; s?: string; port?: number };
  onSelectionChange?: (p: string, c: string, v: string, s: string, port: number) => void;
  onOpenHandbook: (section: HandbookSection, id: string) => void;
}) {
  const [data, setData] = useState<AtelierData | null>(atelierCache);
  const [sauces, setSauces] = useState<HandbookEntry[]>([]);
  const [savoirTitles, setSavoirTitles] = useState<Record<string, string>>({});
  const [error, setError] = useState(false);
  const [servings, setServings] = useState(initialSelection?.port || 2);
  const [proteinId, setProteinId] = useState(initialSelection?.p ?? "");
  const [carbId, setCarbId] = useState(initialSelection?.c ?? "");
  const [vegId, setVegId] = useState(initialSelection?.v ?? "");
  const [sauceId, setSauceId] = useState(initialSelection?.s ?? "");
  const [proteinQuery, setProteinQuery] = useState("");
  const [carbQuery, setCarbQuery] = useState("");
  const [vegQuery, setVegQuery] = useState("");
  const [sauceQuery, setSauceQuery] = useState("");
  const [cookMode, setCookMode] = useState(false);
  const [kitchenMode, setKitchenMode] = useState(false);
  const [kitchenTab, setKitchenTab] = useState<"ing" | "steps">("steps");
  const [doneSteps, setDoneSteps] = useState<Record<string, boolean>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const timerStore = useTimers();

  useEffect(() => {
    onSelectionChange?.(proteinId, carbId, vegId, sauceId, servings);
  }, [proteinId, carbId, vegId, sauceId, servings, onSelectionChange]);

  useEffect(() => {
    let active = true;
    Promise.all([loadAtelier(), loadHandbookData()])
      .then(([a, h]) => {
        if (active) {
          setData(a);
          setSauces(
            (h.sauces || []).filter(
              (s) => s.recipe && !EXCLUDED_SAUCE_IDS.has(s.id) && !EXCLUDED_SAUCE_CATS.has(s.category)
            )
          );
          setSavoirTitles(Object.fromEntries((h.savoir || []).map((e) => [e.id, e.title])));
          setError(false);
        }
      })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  function randomizeMeal() {
    if (!data || !sauces.length) return;
    const p = data.proteins[Math.floor(Math.random() * data.proteins.length)];
    const okCarbs = data.carbs.filter((c) => !p.ovenTemp || !c.ovenTemp || p.ovenTemp === c.ovenTemp);
    const c = (okCarbs.length ? okCarbs : data.carbs)[Math.floor(Math.random() * (okCarbs.length || data.carbs.length))];
    const okVegs = data.vegetables.filter((v) => (!p.ovenTemp || !v.ovenTemp || p.ovenTemp === v.ovenTemp) && (!c.ovenTemp || !v.ovenTemp || c.ovenTemp === v.ovenTemp));
    const v = (okVegs.length ? okVegs : data.vegetables)[Math.floor(Math.random() * (okVegs.length || data.vegetables.length))];
    const hints = p.pairHints || [];
    const paired = sauces.filter((s) => hints.some((h) => `${s.title} ${s.meta.pair} ${s.category}`.toLocaleLowerCase("sv").includes(h)));
    const s = (paired.length ? paired : sauces)[Math.floor(Math.random() * (paired.length || sauces.length))];
    setProteinId(p.id);
    setCarbId(c.id);
    setVegId(v.id);
    setSauceId(s.id);
    setChecked({});
    setDoneSteps({});
  }

  const protein = useMemo(() => data?.proteins.find((p) => p.id === proteinId) || null, [data, proteinId]);
  const carb = useMemo(() => data?.carbs.find((c) => c.id === carbId) || null, [data, carbId]);
  const veg = useMemo(() => data?.vegetables.find((v) => v.id === vegId) || null, [data, vegId]);
  const sauce = useMemo(() => sauces.find((s) => s.id === sauceId) || null, [sauces, sauceId]);

  const filterParts = (items: AtelierPart[] | undefined, query: string) => {
    if (!items) return [];
    if (!query.trim()) return items;
    return items.filter((item) =>
      matchesSearchQuery(`${item.name} ${item.sub} ${item.tool} ${item.ingredients.map(([, , l]) => l).join(" ")}`, query)
    );
  };

  const filteredProteins = useMemo(() => filterParts(data?.proteins, proteinQuery), [data, proteinQuery]);
  const filteredCarbs = useMemo(() => filterParts(data?.carbs, carbQuery), [data, carbQuery]);
  const filteredVegs = useMemo(() => filterParts(data?.vegetables, vegQuery), [data, vegQuery]);

  const sauceMatches = useMemo(() => {
    const hints = protein?.pairHints || [];
    const hasQ = sauceQuery.trim().length > 0;
    const isMatch = (s: HandbookEntry) => {
      const pair = `${s.title} ${s.meta.pair} ${s.category}`.toLocaleLowerCase("sv");
      return hints.some((h) => pair.includes(h));
    };
    return sauces
      .filter((s) => !hasQ || matchesSearchQuery(`${s.title} ${s.subtitle} ${s.category} ${s.meta.pair} ${(s.recipe?.ingredients || []).join(" ")}`, sauceQuery))
      .map((s) => ({ entry: s, match: isMatch(s) }))
      .sort((a, b) => Number(b.match) - Number(a.match) || a.entry.title.localeCompare(b.entry.title, "sv"));
  }, [sauces, protein, sauceQuery]);

  const activeBlocks = useMemo(() => {
    type Block = {
      id: string;
      role: string;
      name: string;
      minutes: number;
      restMinutes?: number;
      serveImmediately?: boolean;
      ovenTemp?: number;
      tool: string;
      temp?: string;
      method?: string;
      yieldNote?: string;
      sauceEntryId?: string;
      savoirIds?: string[];
      ingredients: string[];
      steps: string[];
    };
    const list: Block[] = [];
    if (protein) {
      list.push({
        id: protein.id,
        role: "Protein",
        name: protein.name,
        minutes: protein.minutes,
        restMinutes: protein.restMinutes,
        serveImmediately: protein.serveImmediately,
        ovenTemp: protein.ovenTemp,
        tool: protein.tool,
        temp: protein.temp,
        savoirIds: protein.savoirIds,
        ingredients: protein.ingredients.map(([q, u, l]) => `${fmtQty(q, servings)} ${u} ${l}`),
        steps: protein.steps,
      });
    }
    if (carb) {
      list.push({
        id: carb.id,
        role: "Kolhydrat",
        name: carb.name,
        minutes: carb.minutes,
        restMinutes: carb.restMinutes,
        serveImmediately: carb.serveImmediately,
        ovenTemp: carb.ovenTemp,
        tool: carb.tool,
        savoirIds: carb.savoirIds,
        ingredients: carb.ingredients.map(([q, u, l]) => `${fmtQty(q, servings)} ${u} ${l}`),
        steps: carb.steps,
      });
    }
    if (veg) {
      list.push({
        id: veg.id,
        role: "Grönsak",
        name: veg.name,
        minutes: veg.minutes,
        restMinutes: veg.restMinutes,
        serveImmediately: veg.serveImmediately,
        ovenTemp: veg.ovenTemp,
        tool: veg.tool,
        savoirIds: veg.savoirIds,
        ingredients: veg.ingredients.map(([q, u, l]) => `${fmtQty(q, servings)} ${u} ${l}`),
        steps: veg.steps,
      });
    }
    if (sauce?.recipe) {
      const base = parseBaseServings(sauce.recipe.yield);
      const factor = servings / base;
      list.push({
        id: sauce.id,
        role: "Sås",
        name: sauce.title,
        minutes: parseActiveMinutes(sauce.recipe.time),
        tool: sauce.meta.tool,
        method: sauce.recipe.method,
        yieldNote: servings === base ? sauce.recipe.yield : `skalad till ${servings} port`,
        sauceEntryId: sauce.id,
        ingredients: servings === base ? sauce.recipe.ingredients : sauce.recipe.ingredients.map((line) => scaleIngredientText(line, factor)),
        steps: sauce.recipe.steps,
      });
    }
    return list;
  }, [protein, carb, veg, sauce, servings]);

  const totalMinutes = useMemo(
    () => Math.max(0, ...activeBlocks.map((b) => b.minutes + (b.restMinutes || 0))),
    [activeBlocks]
  );
  const timeline = useMemo(
    () => [...activeBlocks].sort((a, b) => (b.minutes + (b.restMinutes || 0)) - (a.minutes + (a.restMinutes || 0))),
    [activeBlocks]
  );

  const ovenConflict = useMemo(() => {
    const withOven = activeBlocks.filter((b) => typeof b.ovenTemp === "number");
    const temps = [...new Set(withOven.map((b) => b.ovenTemp!))].sort((a, b) => a - b);
    if (temps.length < 2) return null;
    return { items: withOven, temps };
  }, [activeBlocks]);

  const mealTitle = useMemo(() => {
    if (!activeBlocks.length) return "Välj dina delar";
    if (activeBlocks.length === 1) return activeBlocks[0].name;
    const rest = activeBlocks.slice(1).map((b) => formatPartTitle(b.name, b.role));
    return `${activeBlocks[0].name} med ${rest.length > 1 ? `${rest.slice(0, -1).join(", ")} & ${rest[rest.length - 1]}` : rest[0]}`;
  }, [activeBlocks]);

  function startBlockTimer(name: string, minutes: number) {
    if (minutes <= 0) return;
    const key = quickTimerKey(name, minutes);
    const existing = timerStore.view?.timers.find((t) => t.key === key);
    void timerAction(key, "start", existing?.revision ?? 0);
  }

  return <>
    {!kitchenMode && (
      <section className="homeHero">
        <div className="heroIntro">
          <p className="kicker">BYGG DIN EGEN RÄTT · KOMPONERA MIDDAGEN</p>
          <h1>L’<i>Atelier</i></h1>
          <p className="hbSub">Välj protein, kolhydrat, grönsak och sås från Les Sauces – så får du en komplett receptvy med portionsskalning och smart startordning.</p>
        </div>
        <div className="searchPanel atServingsBox">
          <span className="kicker">ANTAL PORTIONER</span>
          <div className="atServingsRow">
            <button type="button" onClick={() => setServings((n) => Math.max(1, n - 1))} disabled={servings <= 1} aria-label="Minska portioner">−</button>
            <b>{servings} {servings === 1 ? "portion" : "portioner"}</b>
            <button type="button" onClick={() => setServings((n) => Math.min(12, n + 1))} disabled={servings >= 12} aria-label="Öka portioner">+</button>
          </div>
          <p className="atHint">Alla delar — inklusive såsen — skalas automatiskt till valt antal portioner.</p>
        </div>
      </section>
    )}

    <section className="latest">
      {error || !data ? (
        <div className="noResults"><b>{error ? "Kunde inte ladda L’Atelier." : "Laddar byggblock…"}</b></div>
      ) : (
        <div className="atWrap">
          <div className="atModeBar">
            {!kitchenMode && (
              <button type="button" className="atModeBtn" onClick={randomizeMeal}>
                🎲 Slumpa smart middag
              </button>
            )}
            {!kitchenMode && activeBlocks.length > 0 && (
              <button type="button" className={`atModeBtn${cookMode ? " active" : ""}`} onClick={() => setCookMode((v) => !v)}>
                {cookMode ? "✎ Ändra dina val" : "Dölj väljarna"}
              </button>
            )}
            {activeBlocks.length > 0 && (
              <button type="button" className={`atModeBtn${kitchenMode ? " active" : ""}`} aria-pressed={kitchenMode} onClick={() => setKitchenMode((v) => !v)}>
                {kitchenMode ? "✕ Avsluta köksläge" : "🍳 Köksläge"}
              </button>
            )}
          </div>

          {!cookMode && !kitchenMode && (
            <div className="atPickers">
              <div className="paper atCol">
                <p className="kicker">1. PROTEIN ({data.proteins.length})</p>
                <span className="searchInputWrap">
                  <input className="atSauceSearch" value={proteinQuery} onChange={(e) => setProteinQuery(e.target.value)} placeholder="Sök protein (t.ex. lax, entrecôte)…" aria-label="Sök protein" />
                  {proteinQuery && <button type="button" className="searchClearBtn" onClick={() => setProteinQuery("")} aria-label="Rensa proteinsökning">×</button>}
                </span>
                <div className="atList">
                  <button type="button" className={!proteinId ? "active" : ""} onClick={() => { setProteinId(""); setChecked({}); setDoneSteps({}); }}>
                    <b>Inget protein</b><small>Hoppa över</small>
                  </button>
                  {filteredProteins.map((item) => (
                    <button key={item.id} type="button" className={proteinId === item.id ? "active" : ""} onClick={() => { setProteinId(item.id); setChecked({}); setDoneSteps({}); }}>
                      <b>{item.name}</b><small>{item.sub}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="paper atCol">
                <p className="kicker">2. KOLHYDRAT ({data.carbs.length})</p>
                <span className="searchInputWrap">
                  <input className="atSauceSearch" value={carbQuery} onChange={(e) => setCarbQuery(e.target.value)} placeholder="Sök kolhydrat (t.ex. potatis, ris)…" aria-label="Sök kolhydrat" />
                  {carbQuery && <button type="button" className="searchClearBtn" onClick={() => setCarbQuery("")} aria-label="Rensa kolhydratsökning">×</button>}
                </span>
                <div className="atList">
                  <button type="button" className={!carbId ? "active" : ""} onClick={() => { setCarbId(""); setChecked({}); setDoneSteps({}); }}>
                    <b>Ingen kolhydrat</b><small>Hoppa över</small>
                  </button>
                  {filteredCarbs.map((item) => (
                    <button key={item.id} type="button" className={carbId === item.id ? "active" : ""} onClick={() => { setCarbId(item.id); setChecked({}); setDoneSteps({}); }}>
                      <b>{item.name}</b><small>{item.sub}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="paper atCol">
                <p className="kicker">3. GRÖNSAK ({data.vegetables.length})</p>
                <span className="searchInputWrap">
                  <input className="atSauceSearch" value={vegQuery} onChange={(e) => setVegQuery(e.target.value)} placeholder="Sök grönsak (t.ex. sparris, broccoli)…" aria-label="Sök grönsak" />
                  {vegQuery && <button type="button" className="searchClearBtn" onClick={() => setVegQuery("")} aria-label="Rensa grönsakssökning">×</button>}
                </span>
                <div className="atList">
                  <button type="button" className={!vegId ? "active" : ""} onClick={() => { setVegId(""); setChecked({}); setDoneSteps({}); }}>
                    <b>Ingen grönsak</b><small>Hoppa över</small>
                  </button>
                  {filteredVegs.map((item) => (
                    <button key={item.id} type="button" className={vegId === item.id ? "active" : ""} onClick={() => { setVegId(item.id); setChecked({}); setDoneSteps({}); }}>
                      <b>{item.name}</b><small>{item.sub}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="paper atCol">
                <p className="kicker">4. SÅS ({sauces.length} MIDDAGSSÅSER)</p>
                <span className="searchInputWrap">
                  <input className="atSauceSearch" value={sauceQuery} onChange={(e) => setSauceQuery(e.target.value)} placeholder="Sök sås (t.ex. béarnaise, brunsås)…" aria-label="Sök sås" />
                  {sauceQuery && <button type="button" className="searchClearBtn" onClick={() => setSauceQuery("")} aria-label="Rensa såssökning">×</button>}
                </span>
                <div className="atList">
                  <button type="button" className={!sauceId ? "active" : ""} onClick={() => { setSauceId(""); setChecked({}); setDoneSteps({}); }}>
                    <b>Ingen sås</b><small>Hoppa över</small>
                  </button>
                  {sauceMatches.map(({ entry, match }) => (
                    <button key={entry.id} type="button" className={sauceId === entry.id ? "active" : ""} onClick={() => { setSauceId(entry.id); setChecked({}); setDoneSteps({}); }}>
                      <b>{entry.title} {match && <em className="atMatch">Passar</em>}</b>
                      <small>{entry.recipe?.time}{entry.recipe?.method ? ` · ✦ ${entry.recipe.method}` : ""}</small>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <article className={`paper hbPaper atMeal${kitchenMode ? " isKitchen" : ""}`}>
            <header className="hbHead">
              <p className="kicker">KVÄLLENS KOMPOSITION · {servings} {servings === 1 ? "PORTION" : "PORTIONER"}{activeBlocks.length > 0 ? ` · CA ${totalMinutes} MIN` : ""}</p>
              <h2>{mealTitle}</h2>
            </header>

            {activeBlocks.length === 0 ? (
              <p className="atEmpty">Välj en eller flera delar ovan (protein, kolhydrat, grönsak eller sås) — eller tryck på <b>🎲 Slumpa smart middag</b> för att skapa en komplett komposition med ingredienslista och startordning.</p>
            ) : (
            <>
            {ovenConflict && (
              <div className="atOvenWarn" role="status">
                <strong>⚠ Olika ugnstemperaturer:</strong>{" "}
                {ovenConflict.items.map((b) => `${b.name} (${b.ovenTemp} °C)`).join(" · ")}.{" "}
                Rosta rätten med högst temperatur först och håll den varm (eller välj en spistillagad sida).
              </div>
            )}

            {!kitchenMode && (
              <section className="atTimeline">
                <p className="kicker">VISUELL TIDSLINJE (SÅ ALLT BLIR KLART SAMTIDIGT)</p>
                <div className="atGantt">
                  {timeline.map((b) => {
                    const span = b.minutes + (b.restMinutes || 0);
                    const offset = totalMinutes - span;
                    const leftPct = totalMinutes > 0 ? (offset / totalMinutes) * 100 : 0;
                    const cookPct = totalMinutes > 0 ? (b.minutes / totalMinutes) * 100 : 100;
                    const restPct = totalMinutes > 0 && b.restMinutes ? (b.restMinutes / totalMinutes) * 100 : 0;
                    return (
                      <div key={b.id} className="atGanttRow">
                        <div className="atGanttMeta">
                          <b>{b.name}</b>
                          <small>
                            {offset === 0 ? "Starta direkt" : `Start +${offset} min`} · {b.minutes} min
                            {b.restMinutes ? ` + ${b.restMinutes} min vila` : ""}
                            {b.serveImmediately ? " · Servera direkt" : ""}
                            {b.ovenTemp ? ` · Ugn ${b.ovenTemp} °C` : ""}
                          </small>
                        </div>
                        <div className="atGanttTrack" aria-hidden="true">
                          <div className="atGanttBar" style={{ left: `${leftPct}%`, width: `${cookPct}%` }} />
                          {restPct > 0 && <div className="atGanttRest" style={{ left: `${leftPct + cookPct}%`, width: `${restPct}%` }} title={`Vila ${b.restMinutes} min`} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {kitchenMode && (
              <div className="kitchenMobileTabs" role="tablist" aria-label="Köksläge flikar">
                <button type="button" role="tab" aria-selected={kitchenTab === "ing"} className={kitchenTab === "ing" ? "active" : ""} onClick={() => setKitchenTab("ing")}>Ingredienser</button>
                <button type="button" role="tab" aria-selected={kitchenTab === "steps"} className={kitchenTab === "steps" ? "active" : ""} onClick={() => setKitchenTab("steps")}>Gör så här</button>
              </div>
            )}

            <div className={`hbRecipeCols atBody${kitchenMode ? ` kitchenSplit tab-${kitchenTab}` : ""}`}>
              <div className="hbRecipeIng kitchenStickyIng">
                <h4>Samlad ingredienslista</h4>
                {activeBlocks.map((b) => (
                  <div key={b.id} className="atIngGroup">
                    <p className="kicker">{b.name}{b.yieldNote ? ` (${b.yieldNote})` : ""}</p>
                    <ul>
                      {b.ingredients.map((line, i) => {
                        const k = `${b.id}-${i}`;
                        const done = Boolean(checked[k]);
                        return (
                          <li key={k} className={done ? "checked" : ""}>
                            <button type="button" className="ingredientButton" aria-pressed={done} onClick={() => setChecked((c) => ({ ...c, [k]: !c[k] }))}>
                              {line}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="hbRecipeSteps kitchenSteps">
                <h4>Gör så här (i startordning)</h4>
                <div className="atStepGroups">
                  {timeline.map((b) => (
                    <section key={b.id} className="atStepCard">
                      <div className="atStepCardHead">
                        <h3>{b.name}</h3>
                        <div className="atStepCardMeta">
                          <span>◷ {b.minutes} min{b.restMinutes ? ` (+${b.restMinutes} min vila)` : ""}{b.method ? ` · ✦ ${b.method}` : ""}</span>
                          {timerStore.online && b.minutes > 0 && (
                            <button type="button" className="hbTimerBtn" onClick={() => startBlockTimer(b.name, b.minutes)}>
                              ◷ Timer
                            </button>
                          )}
                        </div>
                      </div>
                      <ol>
                        {b.steps.map((s, idx) => {
                          const sk = `${b.id}-s-${idx}`;
                          const stepDone = Boolean(doneSteps[sk]);
                          return (
                            <li key={idx} className={stepDone ? "stepDone" : ""}>
                              <button type="button" className="stepCheckBtn" aria-pressed={stepDone} title={stepDone ? "Markera som ogjort" : "Markera steg klart"} onClick={() => setDoneSteps((d) => ({ ...d, [sk]: !d[sk] }))}>
                                <i>{stepDone ? "✓" : idx + 1}</i>
                              </button>
                              <span>{s}</span>
                            </li>
                          );
                        })}
                      </ol>
                      <div className="atCardLinks">
                        {b.sauceEntryId && (
                          <button type="button" className="atOpenSauce" onClick={() => onOpenHandbook("sauces", b.sauceEntryId!)}>
                            Öppna hela såsguiden →
                          </button>
                        )}
                        {b.savoirIds?.map((sid) => (
                          <button key={sid} type="button" className="atOpenSauce" onClick={() => onOpenHandbook("savoir", sid)}>
                            {savoirTitles[sid] || "Teknikguide"} →
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            </div>
            </>
            )}
          </article>
        </div>
      )}
    </section>
  </>;
}
