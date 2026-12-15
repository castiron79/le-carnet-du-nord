"use client";

import { useEffect, useMemo, useState } from "react";
import { loadHandbookData, parseActiveMinutes, type HandbookEntry } from "./HandbookView";
import { loadAtelier, type AtelierPart } from "./AtelierView";

export type RecipeSummary = {
  id: string;
  title: string;
  swedishTitle: string;
  protein: string;
  carb: string;
  category: string;
  tags?: string[];
  active: number;
  totalMinutes?: number;
  total: string;
  image?: string;
};

const PROTEINS = ["Alla", "Fisk & skaldjur", "Fågel", "Kött & vilt", "Grönt"] as const;
const TIMES = [
  ["all", "Alla tider"],
  ["fast", "Snabbt (≤ 25 min)"],
  ["week", "Vardag (≤ 45 min)"],
  ["long", "Helg / Långkok"],
] as const;
const VIBES = [
  ["all", "Alla smaker"],
  ["bistro", "Fransk bistro"],
  ["nordic", "Nordisk husman"],
  ["fresh", "Fräscht & syrligt"],
  ["asian", "Asiatisk fusion"],
] as const;

function proteinGroup(text: string): string {
  const low = text.toLocaleLowerCase("sv");
  if (/lax|torsk|kolja|röding|spätta|gös|sej|tonfisk|strömming|fisk|skrei|räk|scampi|mussl|pilgrim|skaldjur/.test(low)) return "Fisk & skaldjur";
  if (/kyckling|anka|anklår|fågel|kalkon/.test(low)) return "Fågel";
  if (/vegetar|grön|halloumi|blomkål|rotselleri|portabello|falafel|bönbiff|lins|tofu|svamp|chèvre|ost|omelett|pannkak/.test(low)) return "Grönt";
  return "Kött & vilt";
}

function estMins(r: RecipeSummary): number {
  if (typeof r.totalMinutes === "number" && r.totalMinutes > 0) return r.totalMinutes;
  const n = Number.parseInt(r.total, 10);
  return Number.isFinite(n) ? n : 40;
}

const EXCLUDED_CATS = new Set(["Efterrättssåser"]);
const EXCLUDED_IDS = new Set(["gastrique"]);

export default function SuggestionBox({
  recipes,
  onSelectRecipe,
  onOpenAtelierCombo,
}: {
  recipes: RecipeSummary[];
  onSelectRecipe: (id: string) => void;
  onOpenAtelierCombo: (p: string, c: string, v: string, s: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pGroup, setPGroup] = useState<string>("Alla");
  const [tMode, setTMode] = useState<string>("all");
  const [vibe, setVibe] = useState<string>("all");
  const [atelier, setAtelier] = useState<{ proteins: AtelierPart[]; carbs: AtelierPart[]; vegetables: AtelierPart[] } | null>(null);
  const [sauces, setSauces] = useState<HandbookEntry[]>([]);

  useEffect(() => {
    if (!open || atelier) return;
    let active = true;
    Promise.all([loadAtelier(), loadHandbookData()])
      .then(([a, h]) => {
        if (!active) return;
        setAtelier(a);
        setSauces((h.sauces || []).filter((s) => s.recipe && !EXCLUDED_IDS.has(s.id) && !EXCLUDED_CATS.has(s.category)));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [open, atelier]);

  const matchingRecipes = useMemo(() => {
    return recipes
      .filter((r) => {
        const txt = `${r.swedishTitle} ${r.title} ${r.protein} ${r.carb} ${r.category} ${(r.tags || []).join(" ")}`;
        if (pGroup !== "Alla" && proteinGroup(r.protein) !== pGroup) return false;
        const mins = estMins(r);
        if (tMode === "fast" && mins > 25) return false;
        if (tMode === "week" && mins > 45) return false;
        if (tMode === "long" && mins < 45) return false;
        const low = txt.toLocaleLowerCase("sv");
        if (vibe === "bistro" && !/fransk|vin|smör|grädd|dragon|béarnaise|bistro/.test(low)) return false;
        if (vibe === "nordic" && !/dill|ren|älg|potatis|nord|lingon|enbär|husman/.test(low)) return false;
        if (vibe === "fresh" && !/citron|lime|örte|sallad|pickl|fräsch|fänkål/.test(low)) return false;
        if (vibe === "asian" && !/miso|soja|ingefär|chili|sesam|teriyaki|ponzu|asiat/.test(low)) return false;
        return true;
      })
      .slice(0, 4);
  }, [recipes, pGroup, tMode, vibe]);

  const atelierCombos = useMemo(() => {
    if (!atelier || !sauces.length) return [];
    const pList = atelier.proteins.filter((p) => {
      if (pGroup !== "Alla" && proteinGroup(p.name) !== pGroup) return false;
      if (tMode === "fast" && p.minutes > 20) return false;
      return true;
    });
    const out: { title: string; mins: number; p: string; c: string; v: string; s: string }[] = [];
    for (let i = 0; i < Math.min(3, pList.length); i++) {
      const p = pList[(i * 2) % pList.length];
      const hints = p.pairHints || [];
      const vibeFilter = (s: HandbookEntry) => {
        const hay = `${s.title} ${s.category} ${s.meta.pair}`.toLocaleLowerCase("sv");
        if (vibe === "bistro") return /beurre|béarnaise|rödvin|peppar|mornay|choron|hollandaise/.test(hay);
        if (vibe === "nordic") return /dill|brun|sandefjord|äggsås|pepparrot|lingon/.test(hay);
        if (vibe === "fresh") return /citron|vinägrett|gremolata|salsa|chimichurri|tzatziki|raita/.test(hay);
        if (vibe === "asian") return /ponzu|teriyaki|miso|nuoc|satay|chili|gochujang/.test(hay);
        return true;
      };
      const matchedSauce =
        sauces.find((s) => vibeFilter(s) && hints.some((h) => `${s.title} ${s.meta.pair} ${s.category}`.toLocaleLowerCase("sv").includes(h))) ||
        sauces.find((s) => vibeFilter(s)) ||
        sauces[i];
      const compatibleCarb =
        atelier.carbs.find((c) => (!p.ovenTemp || !c.ovenTemp || p.ovenTemp === c.ovenTemp) && (tMode !== "fast" || c.minutes <= 20)) ||
        atelier.carbs[0];
      const compatibleVeg =
        atelier.vegetables.find((v) => (!p.ovenTemp || !v.ovenTemp || p.ovenTemp === v.ovenTemp) && (!compatibleCarb.ovenTemp || !v.ovenTemp || compatibleCarb.ovenTemp === v.ovenTemp)) ||
        atelier.vegetables[0];
      const mins = Math.max(
        p.minutes + (p.restMinutes || 0),
        compatibleCarb.minutes,
        compatibleVeg.minutes,
        parseActiveMinutes(matchedSauce.recipe?.time)
      );
      out.push({
        title: `${p.name} med ${compatibleCarb.name.toLocaleLowerCase("sv")}, ${compatibleVeg.name.toLocaleLowerCase("sv")} & ${matchedSauce.title}`,
        mins,
        p: p.id,
        c: compatibleCarb.id,
        v: compatibleVeg.id,
        s: matchedSauce.id,
      });
    }
    return out;
  }, [atelier, sauces, pGroup, tMode, vibe]);

  return (
    <section className="suggestBox" aria-label="Förslagslådan">
      <div className="suggestHead">
        <div>
          <p className="kicker">FÖRSLAGSLÅDAN · SNABBKOMPASS</p>
          <h2>Vet du ungefär vad du är sugen på?</h2>
        </div>
        <button type="button" className={`suggestToggle${open ? " active" : ""}`} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? "✕ Dölj förslag" : "✦ Öppna förslagslådan"}
        </button>
      </div>
      {open && (
        <div className="suggestBody">
          <div className="suggestFilters">
            <div className="suggestRow">
              <span className="kicker">RÅVARA</span>
              <div>{PROTEINS.map((g) => <button key={g} type="button" className={pGroup === g ? "active" : ""} onClick={() => setPGroup(g)}>{g}</button>)}</div>
            </div>
            <div className="suggestRow">
              <span className="kicker">TID</span>
              <div>{TIMES.map(([k, lbl]) => <button key={k} type="button" className={tMode === k ? "active" : ""} onClick={() => setTMode(k)}>{lbl}</button>)}</div>
            </div>
            <div className="suggestRow">
              <span className="kicker">KÄNSLA</span>
              <div>{VIBES.map(([k, lbl]) => <button key={k} type="button" className={vibe === k ? "active" : ""} onClick={() => setVibe(k)}>{lbl}</button>)}</div>
            </div>
          </div>
          <div className="suggestCols">
            <div>
              <p className="kicker">UR DINA SPARADE RECEPT ({matchingRecipes.length})</p>
              {matchingRecipes.length ? (
                <div className="suggestList">
                  {matchingRecipes.map((r) => (
                    <button key={r.id} type="button" className="suggestItem" onClick={() => onSelectRecipe(r.id)}>
                      <b>{r.swedishTitle}</b>
                      <small>{r.title} · ca {estMins(r)} min</small>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="suggestEmpty">Inga sparade recept matchar exakt – men L’Atelier har kompositioner här intill.</p>
              )}
            </div>
            <div>
              <p className="kicker">SKRÄDDARSYDDA KOMPOSITIONER I L’ATELIER</p>
              <div className="suggestList">
                {atelierCombos.map((c) => (
                  <button key={`${c.p}-${c.s}`} type="button" className="suggestItem atelier" onClick={() => onOpenAtelierCombo(c.p, c.c, c.v, c.s)}>
                    <b>{c.title}</b>
                    <small>◷ ca {c.mins} min · Öppna i L’Atelier →</small>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
