"use client";

import { useEffect, useMemo, useState } from "react";
import { loadHandbookData, type HandbookEntry, type HandbookSection } from "./HandbookView";

export type AtelierPart = {
  id: string;
  name: string;
  sub: string;
  minutes: number;
  temp?: string;
  tool: string;
  pairHints?: string[];
  ingredients: [number, string, string][];
  steps: string[];
};

type AtelierData = {
  proteins: AtelierPart[];
  carbs: AtelierPart[];
  vegetables: AtelierPart[];
};

let atelierCache: AtelierData | null = null;
let atelierInflight: Promise<AtelierData> | null = null;

function loadAtelier(): Promise<AtelierData> {
  if (atelierCache) return Promise.resolve(atelierCache);
  if (!atelierInflight) {
    atelierInflight = fetch("atelier-data.json")
      .then((r) => (r.ok ? (r.json() as Promise<AtelierData>) : Promise.reject()))
      .then((d) => (atelierCache = d))
      .catch((e) => { atelierInflight = null; throw e; });
  }
  return atelierInflight;
}

function parseMinutes(timeStr?: string): number {
  if (!timeStr) return 10;
  const h = timeStr.match(/(\d+)\s*tim/);
  const m = timeStr.match(/(\d+)\s*min/);
  if (h) return Number(h[1]) * 60 + (m ? Number(m[1]) : 0);
  if (m) return Number(m[1]);
  return 10;
}

function fmtQty(amount: number, servings: number): string {
  const val = (amount * servings) / 4;
  if (val >= 100) return String(Math.round(val / 5) * 5);
  if (val >= 10) return String(Math.round(val));
  const rounded = Math.round(val * 4) / 4;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(".", ",");
}

export default function AtelierView({
  onOpenHandbook,
}: {
  onOpenHandbook: (section: HandbookSection, id: string) => void;
}) {
  const [data, setData] = useState<AtelierData | null>(atelierCache);
  const [sauces, setSauces] = useState<HandbookEntry[]>([]);
  const [error, setError] = useState(false);
  const [servings, setServings] = useState(4);
  const [proteinId, setProteinId] = useState("stekt-torskrygg");
  const [carbId, setCarbId] = useState("potatispure");
  const [vegId, setVegId] = useState("smorslungad-sparris");
  const [sauceId, setSauceId] = useState("beurre-blanc");
  const [sauceQuery, setSauceQuery] = useState("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    Promise.all([loadAtelier(), loadHandbookData()])
      .then(([a, h]) => {
        if (active) {
          setData(a);
          setSauces((h.sauces || []).filter((s) => s.recipe && s.id !== "radda-skuren-sas"));
          setError(false);
        }
      })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  const protein = useMemo(() => data?.proteins.find((p) => p.id === proteinId) || data?.proteins[0] || null, [data, proteinId]);
  const carb = useMemo(() => data?.carbs.find((c) => c.id === carbId) || null, [data, carbId]);
  const veg = useMemo(() => data?.vegetables.find((v) => v.id === vegId) || null, [data, vegId]);
  const sauce = useMemo(() => sauces.find((s) => s.id === sauceId) || null, [sauces, sauceId]);

  const sauceMatches = useMemo(() => {
    const hints = protein?.pairHints || [];
    const q = sauceQuery.toLocaleLowerCase("sv").trim();
    const isMatch = (s: HandbookEntry) => {
      const pair = `${s.meta.pair} ${s.category}`.toLocaleLowerCase("sv");
      return hints.some((h) => pair.includes(h));
    };
    return sauces
      .filter((s) => !q || `${s.title} ${s.subtitle} ${s.category} ${s.meta.pair}`.toLocaleLowerCase("sv").includes(q))
      .map((s) => ({ entry: s, match: isMatch(s) }))
      .sort((a, b) => Number(b.match) - Number(a.match) || a.entry.title.localeCompare(b.entry.title, "sv"));
  }, [sauces, protein, sauceQuery]);

  const activeBlocks = useMemo(() => {
    type Block = {
      id: string;
      role: string;
      name: string;
      minutes: number;
      tool: string;
      temp?: string;
      method?: string;
      yieldNote?: string;
      sauceEntryId?: string;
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
        tool: protein.tool,
        temp: protein.temp,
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
        tool: carb.tool,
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
        tool: veg.tool,
        ingredients: veg.ingredients.map(([q, u, l]) => `${fmtQty(q, servings)} ${u} ${l}`),
        steps: veg.steps,
      });
    }
    if (sauce?.recipe) {
      list.push({
        id: sauce.id,
        role: "Sås",
        name: sauce.title,
        minutes: parseMinutes(sauce.recipe.time),
        tool: sauce.meta.tool,
        method: sauce.recipe.method,
        yieldNote: sauce.recipe.yield,
        sauceEntryId: sauce.id,
        ingredients: sauce.recipe.ingredients,
        steps: sauce.recipe.steps,
      });
    }
    return list;
  }, [protein, carb, veg, sauce, servings]);

  const totalMinutes = useMemo(() => Math.max(0, ...activeBlocks.map((b) => b.minutes)), [activeBlocks]);
  const timeline = useMemo(() => [...activeBlocks].sort((a, b) => b.minutes - a.minutes), [activeBlocks]);

  const mealTitle = useMemo(() => {
    if (!activeBlocks.length) return "Välj dina delar";
    if (activeBlocks.length === 1) return activeBlocks[0].name;
    const rest = activeBlocks.slice(1).map((b) => b.name.charAt(0).toLocaleLowerCase("sv") + b.name.slice(1));
    return `${activeBlocks[0].name} med ${rest.length > 1 ? `${rest.slice(0, -1).join(", ")} & ${rest[rest.length - 1]}` : rest[0]}`;
  }, [activeBlocks]);

  return <>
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
        <p className="atHint">Protein, kolhydrat &amp; grönsak skalas automatiskt. Såsrecepten visar sin standardmängd.</p>
      </div>
    </section>

    <section className="latest">
      {error || !data ? (
        <div className="noResults"><b>{error ? "Kunde inte ladda L’Atelier." : "Laddar byggblock…"}</b></div>
      ) : (
        <div className="atWrap">
          <div className="atPickers">
            <div className="paper atCol">
              <p className="kicker">1. PROTEIN ({data.proteins.length})</p>
              <div className="atList">
                {data.proteins.map((item) => (
                  <button key={item.id} type="button" className={proteinId === item.id ? "active" : ""} onClick={() => { setProteinId(item.id); setChecked({}); }}>
                    <b>{item.name}</b><small>{item.sub}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="paper atCol">
              <p className="kicker">2. KOLHYDRAT ({data.carbs.length})</p>
              <div className="atList">
                <button type="button" className={!carbId ? "active" : ""} onClick={() => { setCarbId(""); setChecked({}); }}>
                  <b>Ingen kolhydrat</b><small>Hoppa över</small>
                </button>
                {data.carbs.map((item) => (
                  <button key={item.id} type="button" className={carbId === item.id ? "active" : ""} onClick={() => { setCarbId(item.id); setChecked({}); }}>
                    <b>{item.name}</b><small>{item.sub}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="paper atCol">
              <p className="kicker">3. GRÖNSAK ({data.vegetables.length})</p>
              <div className="atList">
                <button type="button" className={!vegId ? "active" : ""} onClick={() => { setVegId(""); setChecked({}); }}>
                  <b>Ingen grönsak</b><small>Hoppa över</small>
                </button>
                {data.vegetables.map((item) => (
                  <button key={item.id} type="button" className={vegId === item.id ? "active" : ""} onClick={() => { setVegId(item.id); setChecked({}); }}>
                    <b>{item.name}</b><small>{item.sub}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="paper atCol">
              <p className="kicker">4. SÅS ({sauces.length} I LES SAUCES)</p>
              <input className="atSauceSearch" value={sauceQuery} onChange={(e) => setSauceQuery(e.target.value)} placeholder="Sök sås (t.ex. béarnaise, brunsås)…" />
              <div className="atList">
                <button type="button" className={!sauceId ? "active" : ""} onClick={() => { setSauceId(""); setChecked({}); }}>
                  <b>Ingen sås</b><small>Hoppa över</small>
                </button>
                {sauceMatches.map(({ entry, match }) => (
                  <button key={entry.id} type="button" className={sauceId === entry.id ? "active" : ""} onClick={() => { setSauceId(entry.id); setChecked({}); }}>
                    <b>{entry.title} {match && <em className="atMatch">Passar</em>}</b>
                    <small>{entry.recipe?.time}{entry.recipe?.method ? ` · ✦ ${entry.recipe.method}` : ""}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <article className="paper hbPaper atMeal">
            <header className="hbHead">
              <p className="kicker">KVÄLLENS KOMPOSITION · {servings} {servings === 1 ? "PORTION" : "PORTIONER"} · CA {totalMinutes} MIN</p>
              <h2>{mealTitle}</h2>
            </header>

            <section className="atTimeline">
              <p className="kicker">SMART STARTORDNING (SÅ ALLT BLIR KLART SAMTIDIGT)</p>
              <div className="atTimeGrid">
                {timeline.map((b, idx) => {
                  const offset = totalMinutes - b.minutes;
                  return (
                    <div key={b.id} className={`atTimeStep${idx === 0 ? " first" : ""}`}>
                      <span className="kicker">{offset === 0 ? "Starta direkt (0 min)" : `Efter ca ${offset} min`}</span>
                      <b>{b.name}</b>
                      <small>Tar ca {b.minutes} min{b.temp ? ` · ${b.temp}` : ""}</small>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="hbRecipeCols atBody">
              <div className="hbRecipeIng">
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

              <div className="hbRecipeSteps">
                <h4>Gör så här (i startordning)</h4>
                <div className="atStepGroups">
                  {timeline.map((b) => (
                    <section key={b.id} className="atStepCard">
                      <div className="atStepCardHead">
                        <h3>{b.name}</h3>
                        <span>◷ {b.minutes} min{b.method ? ` · ✦ ${b.method}` : ""}</span>
                      </div>
                      <ol>
                        {b.steps.map((s, idx) => (
                          <li key={idx}><i>{idx + 1}</i><span>{s}</span></li>
                        ))}
                      </ol>
                      {b.sauceEntryId && (
                        <button type="button" className="atOpenSauce" onClick={() => onOpenHandbook("sauces", b.sauceEntryId!)}>
                          Öppna hela guiden (À la maison / Au restaurant &amp; räddning) →
                        </button>
                      )}
                    </section>
                  ))}
                </div>
              </div>
            </div>
          </article>
        </div>
      )}
    </section>
  </>;
}
