"use client";

import { FormEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { scaleIngredientText, updateRecipePrompt } from "./portion-scaling.mjs";
import { renderQuantityText, portionNotice, type QuantityManifest } from "./quantity-references.mjs";
import TimerOverview from "./TimerOverview";
import SpotifyButton from "./SpotifyButton";
import StepTimer from './StepTimer';
import type {StepTimerDefinition} from './step-timers.mjs';
import { buildPrintableHtml, buildRecipePdfBytes, loadRecipeImageJpeg, type PrintableRecipe } from "./recipe-pdf.mjs";
import HandbookView, { HandbookDrawer, RecipeHandbookLinks, type HandbookSection } from "./HandbookView";
import { matchesSearchQuery } from "./search-utils.mjs";
import { computeArchiveFacets, computeHomeFacets } from "./recipe-filters.mjs";
import AtelierView from "./AtelierView";
import SoupsView from "./SoupsView";
import SuggestionBox from "./SuggestionBox";
import AudioSettingsModal from "./AudioSettingsModal";

type Recipe = {
  id: string; title: string; subtitle: string; swedishTitle: string; description: string;
  publishedAt?: string; updatedAt?: string;
  protein: string; carb: string; category: string; tags?: string[]; allergens?: string[]; storage?: string; sommelier?: string; nutritionMethod?: string; image?: string;
  prep: number; active: number; totalMinutes?: number; total: string; servings: number; occasion: string;
  macros: { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
  ingredients: { heading: string; items: string[] }[];
  quantities?: QuantityManifest;
  steps: { title: string; items: string[]; timers?:StepTimerDefinition[]; illustrations?: { kind: "action" | "result" | "detail"; file: string; alt: string; caption: string }[] }[];
  tips: string[]; why: string[];
};

const seedRecipes: Recipe[] = [];

type Note = { id?:number; text:string; date:string; status?:"open"|"resolved" };
type SortMode = "name" | "newest" | "fastest" | "rating" | "cooked";
type SyncStatus = { state:string; message:string; last_sync?:string|null; revision?:string|null };
const newestFirst=(a:Recipe,b:Recipe)=>(b.publishedAt||b.updatedAt||"").localeCompare(a.publishedAt||a.updatedAt||"")||a.swedishTitle.localeCompare(b.swedishTitle,"sv",{sensitivity:"base"});
const isBaseRecipe=(r:Recipe)=>/grundrecept|tillbehör|sås/i.test(`${r.category} ${r.occasion} ${(r.tags||[]).join(" ")}`);
const NEW_RECIPE_DAYS = 15;
function isNewRecipe(recipe: Recipe, now = new Date()): boolean {
  const raw = recipe.publishedAt || recipe.updatedAt || "";
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return false;
  const published = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today - published) / 86_400_000) < NEW_RECIPE_DAYS;
}

function formatDuration(recipe: Recipe) {
  if (typeof recipe.totalMinutes === "number" && recipe.totalMinutes > 0) {
    if (recipe.totalMinutes >= 60) {
      const hours = Math.floor(recipe.totalMinutes / 60);
      const mins = recipe.totalMinutes % 60;
      return mins ? `${hours} tim ${mins} min` : `${hours} tim`;
    }
    return `${recipe.totalMinutes} min`;
  }
  return recipe.total;
}

function estimatedMinutes(recipe: Recipe) {
  if (typeof recipe.totalMinutes === "number" && recipe.totalMinutes > 0) return recipe.totalMinutes;
  const parsed = Number.parseInt(recipe.total, 10);
  return Number.isFinite(parsed) ? parsed : 9999;
}

function formatIngredientLine(recipe: Recipe, item: string, servings: number) {
  return recipe.quantities
    ? renderQuantityText(item, recipe.quantities, servings / recipe.servings)
    : scaleIngredientText(item, servings / recipe.servings);
}

function FavoriteButton({active,onClick,label="Spara som favorit",className=""}:{active:boolean;onClick:()=>void;label?:string;className?:string}) {
  return <button type="button" className={`favoriteButton ${active?"active":""} ${className}`} onClick={onClick} aria-pressed={active} aria-label={active?"Ta bort från favoriter":label} title={active?"Ta bort från favoriter":label}><span aria-hidden="true">{active?"♥":"♡"}</span></button>;
}

function RecipeInstructions({recipeId,steps,quantities,factor,notice}:{recipeId:string;steps:Recipe["steps"];quantities?:QuantityManifest;factor:number;notice:string}) {
  const [expanded,setExpanded]=useState<Record<string,boolean>>({});
  const [doneSteps,setDoneSteps]=useState<Record<number,boolean>>({});
  const pictures=steps.flatMap((step,i)=>(step.illustrations||[]).map((_,j)=>`${i}-${j}`));
  const setAll=(visible:boolean)=>setExpanded(visible?Object.fromEntries(pictures.map(key=>[key,true])):{});
  const toggle=(key:string)=>setExpanded(current=>({...current,[key]:!current[key]}));
  const toggleDone=(idx:number)=>setDoneSteps(current=>({...current,[idx]:!current[idx]}));
  return <>
    <div className="methodHeading"><h3>Gör så här</h3>{pictures.length>0&&<div className="illustrationBulkActions"><button type="button" onClick={()=>setAll(true)}>Visa alla illustrationer</button><button type="button" onClick={()=>setAll(false)}>Dölj alla</button></div>}</div>
    {notice&&<p className="portionNotice" role="status">{notice}</p>}
    {steps.some(step=>step.timers?.length)&&<p className="visualTimerHint">Timern fortsätter på Green även när skärmen är avstängd.</p>}
    {steps.map((step,i)=><section className={`step${doneSteps[i]?" stepDone":""}`} key={i}><button type="button" className="stepCheckBtn" aria-pressed={Boolean(doneSteps[i])} title={doneSteps[i]?"Markera steg som ogjort":"Markera steg klart"} onClick={()=>toggleDone(i)}><i>{doneSteps[i]?"✓":i+1}</i></button><div className="stepContents"><h4>{renderQuantityText(step.title,quantities,factor)}</h4><ul>{step.items.map((value,j)=><li key={j}>{renderQuantityText(value,quantities,factor)}</li>)}</ul><div className="stepControls">{(step.timers||[]).slice(0,-1).map(timer=><StepTimer key={timer.id} recipeId={recipeId} timer={timer} showLabel/>)}<div className="stepControlRow">{(step.timers||[]).slice(-1).map(timer=><StepTimer key={timer.id} recipeId={recipeId} timer={timer} showLabel={(step.timers?.length||0)>1}/>)}{(step.illustrations||[]).map((picture,j)=>{
      const id=`illustration-${i+1}-${j+1}`,key=`${i}-${j}`,visible=Boolean(expanded[key]);
      const verb=picture.kind==="result"?"Visa hur det ska se ut":"Visa illustration";
      return <button key={key} type="button" className="illustrationToggle" aria-label={visible?"Dölj illustration":verb} title={visible?"Dölj illustration":verb} aria-expanded={visible} aria-controls={id} onClick={()=>toggle(key)}><span className="illustrationLabel">{visible?"Dölj illustration":verb}</span><span aria-hidden="true" className="illustrationSymbol">▧ {visible?"−":"+"}</span></button>;
    })}</div></div>{(step.illustrations||[]).map((picture,j)=>{
      const id=`illustration-${i+1}-${j+1}`,key=`${i}-${j}`,visible=Boolean(expanded[key]);
      return <div className="stepIllustration" key={key}>
        <div className="illustrationPanel" id={id} hidden={!visible}>{visible&&<figure><img src={picture.file} alt={picture.alt} loading="lazy" decoding="async"/>{picture.caption&&<figcaption>{picture.caption}</figcaption>}</figure>}</div>
      </div>;
    })}</div></section>)}
  </>;
}

const FRENCH_PARTICLES = new Set(["au","aux","à","la","le","les","de","des","du","d'","en","et","med","och","i","av","som","pour","sur","sans"]);

function toMenuWord(word: string, index: number) {
  if (!word) return word;
  const lower = word.toLocaleLowerCase("fr");
  if (index > 0 && FRENCH_PARTICLES.has(lower)) return lower;
  return lower.charAt(0).toLocaleUpperCase("fr") + lower.slice(1);
}

function FrenchMenuTitle({ text }: { text: string }) {
  const tokens = text.split(/(\s+)/);
  let wordIndex = 0;
  return (
    <span className="frenchMenuTitle">
      {tokens.map((token, idx) => {
        if (/^\s+$/.test(token)) return token;
        const currentIndex = wordIndex++;
        const lower = token.toLocaleLowerCase("fr");
        if (currentIndex > 0 && FRENCH_PARTICLES.has(lower)) {
          return <em key={idx}>{lower}</em>;
        }
        return <span key={idx}>{toMenuWord(token, currentIndex)}</span>;
      })}
    </span>
  );
}

function RecipeCarousel({recipes,ratings,onSelect,label}:{recipes:Recipe[];ratings:Record<string,number>;onSelect:(recipe:Recipe)=>void;label:string}) {
  const track=useRef<HTMLDivElement>(null);
  const scroll=(direction:number)=>track.current?.scrollBy({left:direction*track.current.clientWidth,behavior:"smooth"});
  const now=new Date();
  return <div className="carousel">
    <button type="button" className="carouselArrow previous" onClick={()=>scroll(-1)} aria-label={`Visa föregående recept i ${label}`}>‹</button>
    <div className="recipeCarousel" ref={track} aria-label={label}>{recipes.slice(0,12).map((recipe,index)=>{const badge=ratings[recipe.id]?`${ratings[recipe.id]} ★`:isNewRecipe(recipe,now)?"NYTT":null;return <button className={`recipeTile tile${index+1}`} key={recipe.id} onClick={()=>onSelect(recipe)}><div className="tileImage">{recipe.image?<img src={recipe.image} alt=""/>:<span>{recipe.protein.slice(0,1)}</span>}{badge&&<em>{badge}</em>}</div><div className="tileCopy"><small>{formatDuration(recipe)}</small><h3><FrenchMenuTitle text={recipe.title}/></h3><p>{recipe.swedishTitle}</p></div></button>;})}</div>
    <button type="button" className="carouselArrow next" onClick={()=>scroll(1)} aria-label={`Visa fler recept i ${label}`}>›</button>
  </div>;
}

export default function Home() {
  const [archiveView,setArchiveView]=useState<"list"|"grid"|"wide">(()=>{if(typeof window==="undefined")return "list";try{const saved=localStorage.getItem("carnet-archive-view");return saved==="grid"||saved==="wide"?saved:"list";}catch{return "list";}});
  const [theme,setTheme]=useState<"light"|"dark">(()=>{if(typeof window==="undefined")return "light";try{return localStorage.getItem("carnet-theme")==="dark"?"dark":"light";}catch{return "light";}});
  useEffect(()=>{document.documentElement.dataset.theme=theme;},[theme]);
  function changeArchiveView(view:"list"|"grid"|"wide"){setArchiveView(view);try{localStorage.setItem("carnet-archive-view",view);}catch{void 0;}}
  function toggleTheme(){const next=theme==="dark"?"light":"dark";setTheme(next);try{localStorage.setItem("carnet-theme",next);}catch{void 0;}}
  const [recipes,setRecipes]=useState<Recipe[]>(seedRecipes);
  const recipesRef=useRef<Recipe[]>(seedRecipes);
  const [query,setQuery]=useState(""); const [protein,setProtein]=useState("Alla"); const [carb,setCarb]=useState("Alla"); const [selected,setSelected]=useState<Recipe|null>(null); const [showAll,setShowAll]=useState(false);
  const [activeSection,setActiveSection]=useState<"recipes"|"atelier"|"soupes"|HandbookSection>("recipes");
  const [handbookEntryId,setHandbookEntryId]=useState<string|null>(null);
  const [handbookDrawer,setHandbookDrawer]=useState<{section:HandbookSection;id:string}|null>(null);
  const [atelierSelection,setAtelierSelection]=useState<{p?:string;c?:string;v?:string;s?:string;port?:number}>({});
  const [kitchenMode,setKitchenMode]=useState(false);
  const [kitchenTab,setKitchenTab]=useState<"ing"|"steps">("steps");
  const [sortBy,setSortBy]=useState<SortMode>("name"); const [sortAsc,setSortAsc]=useState(true);
  const [archiveName,setArchiveName]=useState(""); const [archiveProtein,setArchiveProtein]=useState("Alla"); const [archiveCarb,setArchiveCarb]=useState("Alla"); const [archiveTag,setArchiveTag]=useState("Alla"); const [archiveOccasion,setArchiveOccasion]=useState("Alla"); const [archiveMaxTime,setArchiveMaxTime]=useState<"Alla"|"30"|"60">("Alla"); const [favoritesOnly,setFavoritesOnly]=useState(false);
  const [checkedIngredients,setCheckedIngredients]=useState<Record<string,boolean>>({});
  const [cooked,setCooked]=useState<Record<string,{count:number;lastCookedAt:string|null}>>(()=>{if(typeof window==="undefined")return {};try{return JSON.parse(localStorage.getItem("carnet-cooked")||"{}");}catch{return {};}});
  const [ratings,setRatings]=useState<Record<string,number>>(()=>{if(typeof window==="undefined")return {};try{return JSON.parse(localStorage.getItem("carnet-ratings")||"{}");}catch{return {};}}); const [notes,setNotes]=useState<Record<string,Note[]>>(()=>{if(typeof window==="undefined")return {};try{return JSON.parse(localStorage.getItem("carnet-notes")||"{}");}catch{return {};}}); const [commentOpen,setCommentOpen]=useState(false); const [draft,setDraft]=useState("");
  const [favorites,setFavorites]=useState<Record<string,string>>(()=>{if(typeof window==="undefined")return {};try{return JSON.parse(localStorage.getItem("carnet-favorites")||"{}");}catch{return {};}});
  const [displayServings,setDisplayServings]=useState(1); const [copyState,setCopyState]=useState<"idle"|"copied"|"fallback">("idle"); const [printMenuOpen,setPrintMenuOpen]=useState(false); const [printNotice,setPrintNotice]=useState("");
  const [keepAwake,setKeepAwake]=useState(false);
  const wakeLockRef=useRef<{release:()=>Promise<void>}|null>(null);
  const printWrapRef=useRef<HTMLDivElement>(null);
  const recipeScrollRef=useRef<number>(0);
  const prevRecipeIdRef=useRef<string|null>(null);
  const [sync,setSync]=useState<SyncStatus>({state:"idle",message:"Kontrollerar receptarkivet…"}); const [syncing,setSyncing]=useState(false);
  const [editorMode,setEditorMode]=useState(false); const [defaultServings,setDefaultServings]=useState<2|4>(2); const [audioOpen,setAudioOpen]=useState(false);

  useEffect(()=>{
    if(typeof window==="undefined"||!("scrollRestoration" in window.history))return;
    const prev=window.history.scrollRestoration;
    window.history.scrollRestoration="manual";
    return()=>{window.history.scrollRestoration=prev;};
  },[]);

  useLayoutEffect(()=>{
    const currentId=activeSection==="recipes"?(selected?.id??null):null;
    const prevId=prevRecipeIdRef.current;
    prevRecipeIdRef.current=currentId;
    if(typeof window==="undefined"||activeSection!=="recipes")return;
    if(!prevId&&currentId){
      document.documentElement.scrollTop=0;
      window.scrollTo({top:0,left:0,behavior:"instant" as ScrollBehavior});
    }else if(prevId&&!currentId){
      const y=recipeScrollRef.current||0;
      document.documentElement.scrollTop=y;
      window.scrollTo({top:y,left:0,behavior:"instant" as ScrollBehavior});
    }
  },[selected,activeSection]);

  useEffect(()=>{
    if(!printMenuOpen)return;
    const onDown=(event:MouseEvent)=>{if(printWrapRef.current&&!printWrapRef.current.contains(event.target as Node))setPrintMenuOpen(false);};
    const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setPrintMenuOpen(false);};
    document.addEventListener("mousedown",onDown);
    document.addEventListener("keydown",onKey);
    return()=>{document.removeEventListener("mousedown",onDown);document.removeEventListener("keydown",onKey);};
  },[printMenuOpen]);

  function applyHash(list:Recipe[]){
    if(typeof window==="undefined")return;
    const hash=window.location.hash;
    setHandbookDrawer(null);
    if(hash==="#atelier"||hash.startsWith("#atelier?")){
      const q=hash.includes("?")?new URLSearchParams(hash.slice(hash.indexOf("?")+1)):null;
      if(q){
        const port=Number.parseInt(q.get("port")||"",10);
        setAtelierSelection({p:q.get("p")??undefined,c:q.get("c")??undefined,v:q.get("v")??undefined,s:q.get("s")??undefined,port:Number.isFinite(port)&&port>=1&&port<=12?port:undefined});
      }
      setSelected(null);
      setPrintMenuOpen(false);
      setActiveSection("atelier");
      setHandbookEntryId(null);
      return;
    }
    if(hash==="#soupes"||hash.startsWith("#soupes=")){
      setSelected(null);
      setPrintMenuOpen(false);
      setActiveSection("soupes");
      setHandbookEntryId(hash.startsWith("#soupes=")?decodeURIComponent(hash.slice("#soupes=".length)):null);
      return;
    }
    if(hash==="#savoir-faire"||hash.startsWith("#savoir-faire=")){
      setSelected(null);
      setPrintMenuOpen(false);
      setActiveSection("savoir");
      setHandbookEntryId(hash.startsWith("#savoir-faire=")?decodeURIComponent(hash.slice("#savoir-faire=".length)):null);
      return;
    }
    if(hash==="#sauces"||hash.startsWith("#sauces=")){
      setSelected(null);
      setPrintMenuOpen(false);
      setActiveSection("sauces");
      setHandbookEntryId(hash.startsWith("#sauces=")?decodeURIComponent(hash.slice("#sauces=".length)):null);
      return;
    }
    setActiveSection("recipes");
    setHandbookEntryId(null);
    if(hash.startsWith("#recept=")){
      const id=decodeURIComponent(hash.slice("#recept=".length));
      const match=list.find(item=>item.id===id);
      if(match){
        setSelected(match);
        setDisplayServings(match.servings||1);
        setCopyState("idle");
        setPrintMenuOpen(false);
        setPrintNotice("");
        setCommentOpen(false);
        setDraft("");
        setCheckedIngredients({});
        return;
      }
    }
    setSelected(null);
    setPrintMenuOpen(false);
    if(hash==="#alla")setShowAll(true);
    else if(!hash)setShowAll(false);
  }

  const cap=(s:string)=>{const t=s.trim();return t?t[0].toLocaleUpperCase("sv")+t.slice(1):"";};
  const normRecipe=(r:Recipe):Recipe=>({...r,protein:cap(r.protein),carb:cap(r.carb),occasion:cap(r.occasion),tags:(r.tags||[]).map(cap).filter(Boolean)});

  useEffect(()=>{
    let active=true;
    let retryId:number|undefined;
    const loadFromApi=()=>fetch("api/recipes",{cache:"no-store"}).then(r=>r.ok?r.json():Promise.reject()).then(data=>{
      if(!active||!Array.isArray(data))return;
      if(data.length){
        const normalized=data.map(normRecipe);
        recipesRef.current=normalized;
        setRecipes(normalized);
        applyHash(normalized);
      }else if(retryId===undefined&&recipesRef.current.length===0){
        retryId=window.setTimeout(()=>{
          if(!active||recipesRef.current.length>0)return;
          fetch("api/recipes",{cache:"no-store"}).then(r=>r.ok?r.json():Promise.reject()).then(next=>{
            if(active&&Array.isArray(next)&&next.length){
              const normalized=next.map(normRecipe);
              recipesRef.current=normalized;
              setRecipes(normalized);
              applyHash(normalized);
            }
          }).catch(()=>{});
        },3000);
      }
    });
    loadFromApi().catch(()=>{
      fetch("seed-recipes.json", { cache: "no-store" }).then(r=>r.ok?r.json():Promise.reject()).then(data=>{
        if(active&&Array.isArray(data)&&data.length){const normalized=data.map(normRecipe);recipesRef.current=normalized;setRecipes(normalized);applyHash(normalized);}
      }).catch(()=>{if(active)applyHash(recipesRef.current);});
    });
    const onHash=()=>{applyHash(recipesRef.current);};
    window.addEventListener("hashchange",onHash);
    window.addEventListener("popstate",onHash);
    return()=>{active=false;if(retryId!==undefined)window.clearTimeout(retryId);window.removeEventListener("hashchange",onHash);window.removeEventListener("popstate",onHash);};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  useEffect(()=>{
    if(!keepAwake){
      wakeLockRef.current?.release().catch(()=>{void 0;});
      wakeLockRef.current=null;
      return;
    }
    let cancelled=false;
    const requestLock=async()=>{
      try{
        const nav=navigator as Navigator&{wakeLock?:{request:(type:"screen")=>Promise<{release:()=>Promise<void>;addEventListener?:(type:string,listener:()=>void)=>void}>}};
        if(!nav.wakeLock)return;
        const sentinel=await nav.wakeLock.request("screen");
        if(cancelled){await sentinel.release().catch(()=>{void 0;});return;}
        wakeLockRef.current=sentinel;
        sentinel.addEventListener?.("release",()=>{if(!cancelled&&document.visibilityState==="hidden")wakeLockRef.current=null;});
      }catch{if(!cancelled)setKeepAwake(false);}
    };
    const onVisibility=()=>{if(document.visibilityState==="visible"&&keepAwake&&!wakeLockRef.current)void requestLock();};
    void requestLock();
    document.addEventListener("visibilitychange",onVisibility);
    return()=>{cancelled=true;document.removeEventListener("visibilitychange",onVisibility);wakeLockRef.current?.release().catch(()=>{void 0;});wakeLockRef.current=null;};
  },[keepAwake]);

  useEffect(()=>{ fetch("api/config",{cache:"no-store"}).then(r=>r.ok?r.json():Promise.reject()).then(data=>{if(typeof data.editorMode==="boolean")setEditorMode(data.editorMode);if(data.defaultServings===4||data.defaultServings===2)setDefaultServings(data.defaultServings);}).catch(()=>{}); },[]);
  useEffect(()=>{ fetch("api/sync").then(r=>r.ok?r.json():Promise.reject()).then(setSync).catch(()=>setSync({state:"local",message:"Lokal förhandsvisning"})); },[]);
  useEffect(()=>{ fetch("api/states").then(r=>r.ok?r.json():Promise.reject()).then(data=>{if(data.ratings)setRatings(data.ratings);if(data.favorites)setFavorites(data.favorites);if(data.cooked)setCooked(data.cooked);}).catch(()=>{}); },[]);
  useEffect(()=>{ if(!selected)return; fetch(`api/state/${selected.id}`).then(r=>r.ok?r.json():Promise.reject()).then(data=>{setRatings(current=>({...current,[selected.id]:data.rating||0}));setFavorites(current=>{const next={...current};if(data.favorite)next[selected.id]=data.favorite_updated_at||new Date().toISOString();else delete next[selected.id];return next;});if(data.cooked)setCooked(current=>({...current,[selected.id]:data.cooked}));setNotes(current=>({...current,[selected.id]:data.notes||[]}));}).catch(()=>{}); },[selected]);
  const matchesRecipeQuery=(recipe:Recipe,q:string)=>matchesSearchQuery(`${recipe.swedishTitle} ${recipe.title} ${recipe.protein} ${recipe.carb} ${(recipe.tags||[]).join(" ")} ${recipe.ingredients.flatMap(g=>g.items).map(item=>renderQuantityText(item,recipe.quantities)).join(" ")}`,q);
  const homeFacets=useMemo(()=>computeHomeFacets(recipes,{query,protein,carb},{matchesQuery:matchesRecipeQuery}),[recipes,query,protein,carb]);
  const filtered=useMemo(()=>[...homeFacets.matched].sort(newestFirst),[homeFacets]);
  const archiveFacets=useMemo(()=>computeArchiveFacets(recipes,{query:archiveName,protein:archiveProtein,carb:archiveCarb,tag:archiveTag,occasion:archiveOccasion,maxTime:archiveMaxTime,favoritesOnly,favorites},{matchesQuery:matchesRecipeQuery,getMinutes:estimatedMinutes}),[recipes,archiveName,archiveProtein,archiveCarb,archiveTag,archiveOccasion,archiveMaxTime,favoritesOnly,favorites]);
  const archive=useMemo(()=>[...archiveFacets.matched].sort((a,b)=>{
    if(sortBy==="newest")return newestFirst(a,b);
    if(sortBy==="fastest")return estimatedMinutes(a)-estimatedMinutes(b)||a.swedishTitle.localeCompare(b.swedishTitle,"sv",{sensitivity:"base"});
    if(sortBy==="rating")return (ratings[b.id]||0)-(ratings[a.id]||0)||a.swedishTitle.localeCompare(b.swedishTitle,"sv",{sensitivity:"base"});
    if(sortBy==="cooked")return (cooked[b.id]?.count||0)-(cooked[a.id]?.count||0)||((cooked[b.id]?.lastCookedAt||"").localeCompare(cooked[a.id]?.lastCookedAt||""))||a.swedishTitle.localeCompare(b.swedishTitle,"sv",{sensitivity:"base"});
    return sortAsc?a.swedishTitle.localeCompare(b.swedishTitle,"sv",{sensitivity:"base"}):b.swedishTitle.localeCompare(a.swedishTitle,"sv",{sensitivity:"base"});
  }),[archiveFacets,sortBy,sortAsc,ratings,cooked]);
  const favoriteRecipes=useMemo(()=>filtered.filter(recipe=>favorites[recipe.id]).sort((a,b)=>favorites[b.id].localeCompare(favorites[a.id])).slice(0,12),[filtered,favorites]);
  const importantIngredients=(recipe:Recipe)=>recipe.ingredients.flatMap(group=>group.items).slice(0,3).map(text=>renderQuantityText(text,recipe.quantities)).join(" · ");
  function pushHash(nextHash:string){if(typeof window==="undefined")return;const target=nextHash||(window.location.pathname+window.location.search);if((window.location.hash||"")!==nextHash)window.history.pushState(null,"",target);}
  function selectRecipe(recipe:Recipe|null,syncHistory=true){if(recipe&&!selected&&typeof window!=="undefined")recipeScrollRef.current=window.scrollY;setActiveSection("recipes");setHandbookEntryId(null);setHandbookDrawer(null);setSelected(recipe);setKitchenMode(false);setDisplayServings(recipe?.servings||1);setCopyState("idle");setPrintMenuOpen(false);setPrintNotice("");setCommentOpen(false);setDraft("");setCheckedIngredients({});if(syncHistory)pushHash(recipe?`#recept=${encodeURIComponent(recipe.id)}`:(showAll?"#alla":""));}
  function goHome(){selectRecipe(null);setShowAll(false);recipeScrollRef.current=0;setActiveSection("recipes");setHandbookEntryId(null);setHandbookDrawer(null);setQuery("");setProtein("Alla");setCarb("Alla");if(typeof window!=="undefined"&&window.location.hash)window.history.replaceState(null,"",window.location.pathname+window.location.search);window.scrollTo({top:0,left:0,behavior:"instant" as ScrollBehavior});}
  function openHandbook(section:HandbookSection,entryId:string|null=null){setSelected(null);setHandbookDrawer(null);setPrintMenuOpen(false);setActiveSection(section);setHandbookEntryId(entryId);const base=section==="savoir"?"#savoir-faire":"#sauces";pushHash(entryId?`${base}=${encodeURIComponent(entryId)}`:base);}
  function openSoups(entryId:string|null=null){setSelected(null);setHandbookDrawer(null);setPrintMenuOpen(false);setActiveSection("soupes");setHandbookEntryId(entryId);pushHash(entryId?`#soupes=${encodeURIComponent(entryId)}`:"#soupes");}
  function openAtelier(sel?:{p?:string;c?:string;v?:string;s?:string;port?:number}){setSelected(null);setHandbookDrawer(null);setPrintMenuOpen(false);setActiveSection("atelier");setHandbookEntryId(null);if(sel){setAtelierSelection(sel);const q=new URLSearchParams({p:sel.p??"",c:sel.c??"",v:sel.v??"",s:sel.s??"",port:String(sel.port||2)});pushHash(`#atelier?${q.toString()}`);}else{setAtelierSelection(undefined);pushHash("#atelier");}}
  function syncAtelierHash(p:string,c:string,v:string,s:string,port:number){if(typeof window==="undefined"||activeSection!=="atelier")return;const q=new URLSearchParams({p,c,v,s,port:String(port)});const next=`#atelier?${q.toString()}`;if(window.location.hash!==next)window.history.replaceState(null,"",next);}
  function toggleIngredient(key:string){setCheckedIngredients(current=>({...current,[key]:!current[key]}));}
  function markCookedToday(id:string){const current=cooked[id]||{count:0,lastCookedAt:null};const optimistic={count:current.count+1,lastCookedAt:new Date().toISOString()};const next={...cooked,[id]:optimistic};setCooked(next);try{localStorage.setItem("carnet-cooked",JSON.stringify(next));}catch{void 0;}fetch("api/cooked",{method:"POST",headers:{"Content-Type":"application/json","X-Carnet-Request":"1"},body:JSON.stringify({recipe_id:id})}).then(r=>r.ok?r.json():Promise.reject()).then(data=>{if(typeof data.count==="number"){setCooked(prev=>{const updated={...prev,[id]:{count:data.count,lastCookedAt:data.lastCookedAt||optimistic.lastCookedAt}};try{localStorage.setItem("carnet-cooked",JSON.stringify(updated));}catch{void 0;}return updated;});}}).catch(()=>{});}
  function rate(id:string,value:number){const next={...ratings,[id]:value};setRatings(next);localStorage.setItem("carnet-ratings",JSON.stringify(next));fetch("api/ratings",{method:"POST",headers:{"Content-Type":"application/json","X-Carnet-Request":"1"},body:JSON.stringify({recipe_id:id,rating:value})}).catch(()=>{});}
  function toggleFavorite(id:string){const active=Boolean(favorites[id]);const next={...favorites};if(active)delete next[id];else next[id]=new Date().toISOString();setFavorites(next);localStorage.setItem("carnet-favorites",JSON.stringify(next));fetch("api/favorites",{method:"POST",headers:{"Content-Type":"application/json","X-Carnet-Request":"1"},body:JSON.stringify({recipe_id:id,favorite:!active})}).catch(()=>{});}
  function submitNote(event:FormEvent){event.preventDefault();if(!selected||!draft.trim())return;const trimmed=draft.trim();const note:Note={text:trimmed,date:new Date().toLocaleDateString("sv-SE"),status:"open"};const next={...notes,[selected.id]:[...(notes[selected.id]||[]),note]};setNotes(next);localStorage.setItem("carnet-notes",JSON.stringify(next));const recipeId=selected.id;fetch("api/notes",{method:"POST",headers:{"Content-Type":"application/json","X-Carnet-Request":"1"},body:JSON.stringify({recipe_id:recipeId,kind:"comment",text:trimmed})}).then(r=>r.ok?r.json():Promise.reject()).then(data=>{if(typeof data.id==="number"){setNotes(current=>{const list=[...(current[recipeId]||[])];const idx=list.findIndex(item=>!item.id&&item.text===trimmed);if(idx>=0)list[idx]={id:data.id,text:trimmed,date:data.date||note.date,status:data.status||"open"};const updated={...current,[recipeId]:list};try{localStorage.setItem("carnet-notes",JSON.stringify(updated));}catch{void 0;}return updated;});}}).catch(()=>{});setDraft("");setCommentOpen(false);}
  function updateNoteStatus(recipeId:string,index:number,note:Note,status:"open"|"resolved"|"deleted"){setNotes(current=>{const list=[...(current[recipeId]||[])];if(status==="deleted")list.splice(index,1);else if(list[index])list[index]={...list[index],status};const updated={...current,[recipeId]:list};try{localStorage.setItem("carnet-notes",JSON.stringify(updated));}catch{void 0;}return updated;});if(typeof note.id==="number"){fetch("api/notes/status",{method:"POST",headers:{"Content-Type":"application/json","X-Carnet-Request":"1"},body:JSON.stringify({recipe_id:recipeId,note_id:note.id,status})}).catch(()=>{});}}
  async function copyUpdateContext(){if(!selected)return;const text=updateRecipePrompt(selected);try{await navigator.clipboard.writeText(text);setCopyState("copied");window.setTimeout(()=>setCopyState("idle"),2200);}catch{setCopyState("fallback");}}
  function printablePayload(recipe:Recipe):PrintableRecipe{const factor=displayServings/recipe.servings;let imageUrl:string|undefined;if(recipe.image){try{imageUrl=typeof window!=="undefined"?new URL(recipe.image,window.location.href).href:recipe.image;}catch{imageUrl=recipe.image;}}return {id:recipe.id,title:recipe.title,subtitle:recipe.subtitle,swedishTitle:recipe.swedishTitle,description:recipe.description,imageUrl,totalLabel:formatDuration(recipe),active:recipe.active,servings:recipe.servings,displayServings,kcal:recipe.macros.kcal,occasion:recipe.occasion,macros:recipe.macros,ingredients:recipe.ingredients.map(g=>({heading:g.heading,items:g.items.map(item=>formatIngredientLine(recipe,item,displayServings))})),steps:recipe.steps.map(s=>({title:renderQuantityText(s.title,recipe.quantities,factor),items:s.items.map(item=>renderQuantityText(item,recipe.quantities,factor))})),tips:recipe.tips,sommelier:recipe.sommelier,storage:recipe.storage,allergens:recipe.allergens,why:recipe.why};}
  function printRecipe(){if(!selected)return;setPrintMenuOpen(false);const html=buildPrintableHtml(printablePayload(selected));try{const popup=window.open("","_blank","width=900,height=720");if(popup&&popup.document){popup.document.open();popup.document.write(html);popup.document.close();popup.focus();const img=popup.document.images[0];let done=false;const go=()=>{if(done)return;done=true;try{popup.print();}catch{void 0;}};if(img&&!img.complete){img.onload=go;img.onerror=go;window.setTimeout(go,600);}else window.setTimeout(go,150);return;}}catch{void 0;}try{window.print();}catch{setPrintNotice("Utskrift blockeras i den här vyn – välj Spara som PDF.");}}
  async function saveRecipePdf(){if(!selected)return;setPrintMenuOpen(false);const payload=printablePayload(selected);const imageJpeg=await loadRecipeImageJpeg(payload.imageUrl);const bytes=buildRecipePdfBytes({...payload,imageJpeg});const copy=new Uint8Array(bytes.byteLength);copy.set(bytes);const blob=new Blob([copy],{type:"application/pdf"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download=`${selected.id}-${displayServings}port.pdf`;document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),4000);setPrintNotice("PDF sparad ✓");window.setTimeout(()=>setPrintNotice(""),2500);}
  function syncNow(){setSyncing(true);fetch("api/sync",{method:"POST",headers:{"Content-Type":"application/json","X-Carnet-Request":"1"},body:"{}"}).then(async response=>{const status=await response.json();setSync(status);if(response.ok)return fetch("api/recipes");throw new Error(status.message);}).then(response=>response.json()).then(data=>{if(Array.isArray(data)&&data.length){const normalized=data.map(normRecipe);recipesRef.current=normalized;setRecipes(normalized);}}).catch(error=>setSync({state:"error",message:error instanceof Error?error.message:"Synkroniseringen misslyckades"})).finally(()=>setSyncing(false));}
  const wakeAvailable=typeof navigator!=="undefined"&&"wakeLock"in navigator;
  const hasHomeFilter=Boolean(query.trim()||protein!=="Alla"||carb!=="Alla");
  return <main>
    <header className="masthead"><button className="wordmark" onClick={goHome}><span className="crown">♛</span><b>LE CARNET DU NORD</b><small>RECETTES DE LA MAISON</small></button><div className="syncArea"><button type="button" className={`syncIconBtn ${sync.state}`} onClick={syncNow} disabled={syncing} title={sync.message} aria-label="Hämta nya recept från GitHub">{syncing?"↻ Hämtar…":`● ${sync.state==="error"?"Synkfel":"↻ Uppdatera"}`}</button><button type="button" className="audioSettingsBtn" onClick={()=>setAudioOpen(true)} aria-label="Ljud och högtalare för timerlarm">🔊 Ljud</button><button type="button" className="themeToggle" onClick={toggleTheme} aria-pressed={theme==="dark"}>{theme==="dark"?"☀ Ljust tema":"☾ Mörkt tema"}</button></div></header>
    <nav className="sectionBar" aria-label="Huvudsektioner"><button type="button" className={activeSection==="recipes"?"active":""} aria-current={activeSection==="recipes"?"page":undefined} onClick={goHome}>Recept</button><button type="button" className={activeSection==="atelier"?"active":""} aria-current={activeSection==="atelier"?"page":undefined} onClick={()=>openAtelier()}>L’Atelier</button><button type="button" className={activeSection==="savoir"?"active":""} aria-current={activeSection==="savoir"?"page":undefined} onClick={()=>openHandbook("savoir")}>Le Savoir-Faire</button><button type="button" className={activeSection==="sauces"?"active":""} aria-current={activeSection==="sauces"?"page":undefined} onClick={()=>openHandbook("sauces")}>Les Sauces</button><button type="button" className={activeSection==="soupes"?"active":""} aria-current={activeSection==="soupes"?"page":undefined} onClick={()=>openSoups()}>Les Soupes</button>{wakeAvailable&&activeSection!=="recipes"&&<button type="button" className={`sectionWake ${keepAwake?"active":""}`} aria-pressed={keepAwake} onClick={()=>setKeepAwake(v=>!v)}>{keepAwake?"☀ Vaken ✓":"☀ Håll vaken"}</button>}</nav>
    {activeSection==="atelier" ? <AtelierView key={JSON.stringify(atelierSelection)} initialSelection={atelierSelection} onSelectionChange={syncAtelierHash} onOpenHandbook={(sec,id)=>setHandbookDrawer({section:sec,id})} /> : activeSection==="soupes" ? <SoupsView entryId={handbookEntryId} defaultServings={defaultServings} onSelectEntry={id=>openSoups(id)} onOpenHandbook={(sec,id)=>setHandbookDrawer({section:sec,id})} /> : activeSection!=="recipes" ? <HandbookView key={activeSection} section={activeSection} entryId={handbookEntryId} defaultServings={defaultServings} onSelectEntry={id=>openHandbook(activeSection,id)} /> : !selected ? <>
      {!showAll && <section className="homeHero clickableHero"><button type="button" className="heroHomeButton" onClick={goHome} aria-label="Återställ sökning och visa de senaste recepten" title="Återställ sökning och visa de senaste recepten"/><div className="heroIntro"><p className="kicker">NORDISKA RÅVAROR · FRANSK SJÄL</p><h1>Vad vill du<br/><i>laga idag?</i></h1></div><div className="searchPanel"><label><span>SÖK I REPERTOAREN</span><span className="searchInputWrap"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Namn eller råvara (t.ex. lax dill)"/>{query&&<button type="button" className="searchClearBtn" onClick={()=>setQuery("")} aria-label="Rensa sökning">×</button>}</span></label><div className="selects"><label>PROTEIN<span className="selectClearWrap"><select className={protein!=="Alla"?"hasClear":""} value={protein} onChange={e=>setProtein(e.target.value)}>{homeFacets.proteins.map(x=><option key={x}>{x}</option>)}</select>{protein!=="Alla"&&<button type="button" className="selectClearBtn" onClick={()=>setProtein("Alla")} aria-label="Rensa proteinfilter">×</button>}</span></label><span>+</span><label>KOLHYDRAT<span className="selectClearWrap"><select className={carb!=="Alla"?"hasClear":""} value={carb} onChange={e=>setCarb(e.target.value)}>{homeFacets.carbs.map(x=><option key={x}>{x}</option>)}</select>{carb!=="Alla"&&<button type="button" className="selectClearBtn" onClick={()=>setCarb("Alla")} aria-label="Rensa kolhydratfilter">×</button>}</span></label></div></div></section>}
      {!showAll && <SuggestionBox recipes={recipes} onSelectRecipe={id=>{const match=recipes.find(r=>r.id===id);if(match)selectRecipe(match);}} onOpenAtelierCombo={(p,c,v,s)=>{openAtelier({p,c,v,s,port:2});window.scrollTo({top:0,left:0,behavior:"instant" as ScrollBehavior});}}/>}
      <section className={`latest ${showAll?"archiveMode":""}`}>
        <div className="latestHead">
          <div><p className="kicker">{showAll?"HELA REPERTOAREN":"SENAST UR KÖKET"}</p><h2>{showAll?"Toutes les recettes":"Les dernières recettes"}</h2></div>
          <div className="archiveToggle">{showAll&&<span>{archive.length} recept</span>}<button onClick={()=>{const next=!showAll;if(next){setArchiveName(query);setArchiveProtein(protein);setArchiveCarb(carb);setArchiveTag("Alla");setArchiveOccasion("Alla");setArchiveMaxTime("Alla");}setShowAll(next);pushHash(next?"#alla":"");requestAnimationFrame(()=>document.querySelector(".latest")?.scrollIntoView({behavior:"smooth"}))}}>{showAll?"Visa de senaste":"Visa alla recept"}</button></div>
        </div>
        {!showAll?<div className="homeShelves"><RecipeCarousel recipes={filtered} ratings={ratings} onSelect={recipe=>selectRecipe(recipe)} label="De senaste recepten"/><section className="favoriteShelf"><div className="shelfHead"><div><p className="kicker">MINA FAVORITER</p><h2>Mes recettes favorites</h2></div></div>{favoriteRecipes.length?<RecipeCarousel recipes={favoriteRecipes} ratings={ratings} onSelect={recipe=>selectRecipe(recipe)} label="Mina favoriter"/>:<div className="emptyFavorites">{hasHomeFilter?"Inga av dina favoriter matchar sökningen.":"Favoritmarkera ett recept med hjärtat så visas det här."}</div>}</section></div>:
        <div className="archive">
          <div className="archiveTools">
            <div className="archiveFilters" aria-label="Filtrera alla recept">
              <label><span>SÖK</span><span className="searchInputWrap"><input value={archiveName} onChange={event=>setArchiveName(event.target.value)} placeholder="Namn, ingrediens eller tagg"/>{archiveName&&<button type="button" className="searchClearBtn" onClick={()=>setArchiveName("")} aria-label="Rensa sökning">×</button>}</span></label>
              <label><span>PROTEIN</span><span className="selectClearWrap"><select className={archiveProtein!=="Alla"?"hasClear":""} value={archiveProtein} onChange={event=>setArchiveProtein(event.target.value)}>{archiveFacets.proteins.map(value=><option key={value}>{value}</option>)}</select>{archiveProtein!=="Alla"&&<button type="button" className="selectClearBtn" onClick={()=>setArchiveProtein("Alla")} aria-label="Rensa proteinfilter">×</button>}</span></label>
              <label><span>KOLHYDRAT</span><span className="selectClearWrap"><select className={archiveCarb!=="Alla"?"hasClear":""} value={archiveCarb} onChange={event=>setArchiveCarb(event.target.value)}>{archiveFacets.carbs.map(value=><option key={value}>{value}</option>)}</select>{archiveCarb!=="Alla"&&<button type="button" className="selectClearBtn" onClick={()=>setArchiveCarb("Alla")} aria-label="Rensa kolhydratfilter">×</button>}</span></label>
              <label><span>TAGGAR</span><span className="selectClearWrap"><select className={archiveTag!=="Alla"?"hasClear":""} value={archiveTag} onChange={event=>setArchiveTag(event.target.value)}>{archiveFacets.tags.map(value=><option key={value}>{value}</option>)}</select>{archiveTag!=="Alla"&&<button type="button" className="selectClearBtn" onClick={()=>setArchiveTag("Alla")} aria-label="Rensa taggfilter">×</button>}</span></label>
              <label><span>MÅLTIDSTYP</span><span className="selectClearWrap"><select className={archiveOccasion!=="Alla"?"hasClear":""} value={archiveOccasion} onChange={event=>setArchiveOccasion(event.target.value)}>{archiveFacets.occasions.map(value=><option key={value}>{value}</option>)}</select>{archiveOccasion!=="Alla"&&<button type="button" className="selectClearBtn" onClick={()=>setArchiveOccasion("Alla")} aria-label="Rensa måltidstypfilter">×</button>}</span></label>
              <label><span>TID</span><span className="selectClearWrap"><select className={archiveMaxTime!=="Alla"?"hasClear":""} value={archiveMaxTime} onChange={event=>setArchiveMaxTime(event.target.value as "Alla"|"30"|"60")}>{archiveFacets.timeOptions.map(value=><option key={value} value={value}>{value==="Alla"?"Alla tider":value==="30"?"Snabbt (≤ 30 min)":"Under 60 min"}</option>)}</select>{archiveMaxTime!=="Alla"&&<button type="button" className="selectClearBtn" onClick={()=>setArchiveMaxTime("Alla")} aria-label="Rensa tidsfilter">×</button>}</span></label>
            </div>
            <div className="archiveSort" aria-label="Sortera och filtrera recept"><span>SORTERA EFTER</span><button className={sortBy==="name"?"active":""} onClick={()=>{if(sortBy==="name")setSortAsc(value=>!value);else{setSortBy("name");setSortAsc(true);}}}>{sortBy==="name"?(sortAsc?"Namn A–Ö ↑":"Namn Ö–A ↓"):"Namn A–Ö"}</button><button className={sortBy==="newest"?"active":""} onClick={()=>setSortBy("newest")}>Senast tillagd</button><button className={sortBy==="fastest"?"active":""} onClick={()=>setSortBy("fastest")}>Snabbast</button><button className={sortBy==="rating"?"active":""} onClick={()=>setSortBy("rating")}>Högst betyg</button><button className={sortBy==="cooked"?"active":""} onClick={()=>setSortBy("cooked")}>Mest lagad</button><button className={`favoritesFilter ${favoritesOnly?"active":""}`} onClick={()=>setFavoritesOnly(value=>!value)} aria-pressed={favoritesOnly}>Favoriter</button>{(archiveName||archiveProtein!=="Alla"||archiveCarb!=="Alla"||archiveTag!=="Alla"||archiveOccasion!=="Alla"||archiveMaxTime!=="Alla"||favoritesOnly)&&<button className="clearFilters" onClick={()=>{setArchiveName("");setArchiveProtein("Alla");setArchiveCarb("Alla");setArchiveTag("Alla");setArchiveOccasion("Alla");setArchiveMaxTime("Alla");setFavoritesOnly(false)}}>✕ Rensa filter</button>}</div>
          </div>
          <div className="archiveViewToggle" role="group" aria-label="Visa recepten som"><button type="button" aria-pressed={archiveView==="list"} onClick={()=>changeArchiveView("list")}>☰ Lista</button><button type="button" aria-pressed={archiveView==="grid"} onClick={()=>changeArchiveView("grid")}>▦ Kort</button><button type="button" aria-pressed={archiveView==="wide"} onClick={()=>changeArchiveView("wide")}>▭ Breda kort</button></div>
          {archiveView==="list"?<><div className="archiveLabels" aria-hidden="true"><span>Rätt</span><span className="archiveIngredientsLabel">Viktigaste ingredienser</span><span>Total tid</span></div>
          <div className="archiveList">{archive.map((r,index)=><div key={r.id} className="archiveRow"><button className="archiveOpen" onClick={()=>selectRecipe(r)} aria-label={`Öppna ${r.swedishTitle}`}/><span className="archiveNumber">{String(index+1).padStart(2,"0")}</span><span className="archiveThumb">{r.image?<img src={r.image} alt=""/>:<span>{r.protein.slice(0,1)}</span>}</span><span className="archiveName"><b>{r.swedishTitle}{isBaseRecipe(r)&&<em className="baseBadge">Grundrecept</em>}</b><small>{r.title}</small></span><span className="archiveIngredients">{importantIngredients(r)}</span><span className="archiveTime">◷ {formatDuration(r)}</span><FavoriteButton active={Boolean(favorites[r.id])} onClick={()=>toggleFavorite(r.id)} className="archiveFavorite"/></div>)}</div></>:<div className={archiveView==="wide"?"archiveCardGrid wideCards":"archiveCardGrid"}>{archive.map(recipe=><article className={archiveView==="wide"?"archiveCard wideCard":"archiveCard"} key={recipe.id}><button className="cardOpen" onClick={()=>selectRecipe(recipe)} aria-label={`Öppna ${recipe.swedishTitle}`}/><div className="cardImage">{recipe.image?<img src={recipe.image} alt="" loading="lazy"/>:<span aria-hidden="true">♛</span>}</div><div className="cardCopy"><h3>{recipe.swedishTitle}</h3><p className="cardFrench">{recipe.title}</p><p className="cardDescription">{recipe.description}</p></div><div className="cardMeta"><span><span aria-hidden="true">◷</span> {formatDuration(recipe)}</span><span title="Kalorier per portion">{recipe.macros.kcal} kcal</span>{ratings[recipe.id]?<span className="cardRating" title={`Betyg ${ratings[recipe.id]} av 5`}>★ {ratings[recipe.id]}</span>:null}<FavoriteButton active={Boolean(favorites[recipe.id])} onClick={()=>toggleFavorite(recipe.id)}/></div></article>)}</div>}
        </div>}
        {(showAll?archive.length:filtered.length)===0&&<div className="noResults">{recipes.length===0&&sync.state==="unconfigured"?<><b>Receptarkivet är inte anslutet ännu</b><span>Lägg in din skrivskyddade GitHub-token under tilläggets flik Konfiguration i Home Assistant och tryck ↻ Uppdatera.</span></>:<><b>Inga recept funna</b><span>Prova en annan kombination.</span></>}</div>}
      </section>
    </> : <article className={`recipePage${kitchenMode?" isKitchen":""}`}>
      {!kitchenMode&&<section className="recipeHero"><div className="recipeTitle"><div className="ornament">— ♛ —</div><h1><FrenchMenuTitle text={selected.title}/></h1><h2>{selected.subtitle}</h2><p>{selected.description}</p></div><div className="heroDish">{selected.image?<img src={selected.image} alt={selected.swedishTitle}/>:<span>{selected.protein}</span>}</div></section>}
      <section className="facts"><div><i className="factIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg></i><b>{formatDuration(selected)}</b><span>Total tid</span></div><div><i className="factIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10M7 20h10M8 4c0 4 4 6 4 8s-4 4-4 8M16 4c0 4-4 6-4 8s4 4 4 8"/><path d="M10 17h4"/></svg></i><b>{selected.active} minuter</b><span>Aktiv tid</span></div><div className="portionFact"><i className="factIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M7 19h10M15 6l-3 6"/></svg></i><b className="portionValue" aria-live="polite">{displayServings} {displayServings===1?"portion":"portioner"}</b><div className="portionControls" aria-label="Ändra antal portioner"><button onClick={()=>setDisplayServings(value=>Math.max(1,value-1))} disabled={displayServings<=1} aria-label="Minska antal portioner">−</button><button onClick={()=>setDisplayServings(value=>Math.min(20,value+1))} disabled={displayServings>=20} aria-label="Öka antal portioner">+</button></div></div><div><i className="factIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3c2.5 3.5 5 6 5 10a5 5 0 1 1-10 0c0-2.5 1.2-4.5 2.5-6 0 2 1.5 3 2.5 3 .5-2.5 0-5 0-7z"/></svg></i><b>{selected.macros.kcal} kcal</b><span>Per portion</span></div><div><i className="factIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round"><path d="M4 16h16"/><path d="M5 16a7 7 0 0 1 14 0"/><circle cx="12" cy="7.5" r="1.2"/><path d="M3 19h18"/></svg></i><b>{selected.occasion}</b><span>Passar som</span></div></section>
      <div className="recipeUtilityBar"><button type="button" className="utilityBack" onClick={()=>selectRecipe(null)}>← Till receptarkivet</button><div className="utilityButtons"><button type="button" className={`kitchenToggle ${kitchenMode?"active":""}`} aria-pressed={kitchenMode} onClick={()=>setKitchenMode(v=>!v)}>{kitchenMode?"✕ Avsluta köksläge":"🍳 Köksläge"}</button>{wakeAvailable&&<button type="button" className={`wakeLockToggle ${keepAwake?"active":""}`} aria-pressed={keepAwake} onClick={()=>setKeepAwake(value=>!value)}>{keepAwake?"Skärmen hålls vaken ✓":"Håll skärmen vaken"}</button>}<div className="printMenuWrap" ref={printWrapRef}><button type="button" className="printButton" aria-expanded={printMenuOpen} aria-haspopup="menu" onClick={()=>setPrintMenuOpen(value=>!value)}>Skriv ut ▾</button>{printMenuOpen&&<div className="printMenu" role="menu" aria-label="Utskrift och PDF"><button type="button" role="menuitem" onClick={printRecipe}>Skriv ut…</button><button type="button" role="menuitem" onClick={saveRecipePdf}>Spara som PDF</button></div>}</div>{printNotice&&<span className="printNotice" role="status">{printNotice}</span>}</div></div>
      {kitchenMode&&<div className="kitchenMobileTabs" role="tablist" aria-label="Köksläge flikar"><button type="button" role="tab" aria-selected={kitchenTab==="ing"} className={kitchenTab==="ing"?"active":""} onClick={()=>setKitchenTab("ing")}>Ingredienser</button><button type="button" role="tab" aria-selected={kitchenTab==="steps"} className={kitchenTab==="steps"?"active":""} onClick={()=>setKitchenTab("steps")}>Gör så här</button></div>}
      <section className={`recipeBody${kitchenMode?` kitchenSplit tab-${kitchenTab}`:""}`}><div className="paper ingredients kitchenStickyIng"><h3>Ingredienser</h3><p className="ingredientHint">Klicka på en ingrediens för att bocka av</p>{displayServings!==selected.servings&&<p className="portionNotice">Mängder för {displayServings} {displayServings===1?"portion":"portioner"} · original {selected.servings}</p>}{selected.ingredients.map(g=><section key={g.heading}><h4>{g.heading}</h4><ul>{g.items.map((x,index)=>{const key=`${g.heading}-${index}`;const isChecked=Boolean(checkedIngredients[key]);return <li key={key} className={isChecked?"checked":""}><button type="button" className="ingredientButton" aria-pressed={isChecked} onClick={()=>toggleIngredient(key)}>{formatIngredientLine(selected,x,displayServings)}</button></li>;})}</ul></section>)}</div><div className="paper method kitchenSteps"><RecipeInstructions key={selected.id} recipeId={selected.id} steps={selected.steps} quantities={selected.quantities} factor={displayServings/selected.servings} notice={portionNotice(displayServings,selected.servings,Boolean(selected.quantities))}/></div>{!kitchenMode&&<aside><div className="paper"><h3>Serveringstips</h3><ul>{selected.tips.map(x=><li key={x}>{x}</li>)}</ul></div>{selected.sommelier&&<div className="paper sommelier"><h3>L’accord du sommelier</h3><p>{selected.sommelier}</p></div>}{selected.storage&&<div className="paper storage"><h3>Förvaring</h3><p>{selected.storage}</p></div>}{selected.allergens&&<div className="paper allergens"><h3>Allergener</h3>{selected.allergens.length?<ul className="allergenList">{selected.allergens.map(item=><li key={item}>{item}</li>)}</ul>:<p className="allergenNone">Inga deklarerade allergener.</p>}</div>}<RecipeHandbookLinks text={`${selected.swedishTitle} ${selected.description} ${selected.steps.map(s=>`${s.title} ${s.items.join(" ")}`).join(" ")}`} onOpen={(sec,id)=>setHandbookDrawer({section:sec,id})}/><div className="paper macros"><h3>Näringsvärde</h3><small>PER PORTION · BERÄKNAT</small>{Object.entries(selected.macros).map(([k,v])=><div key={k}><span>{{kcal:"Kalorier",protein:"Protein",carbs:"Kolhydrater",fat:"Fett",fiber:"Fiber"}[k]}</span><b>{v}{k==="kcal"?" kcal":" g"}</b></div>)}{selected.nutritionMethod&&<details className="nutritionMethod"><summary>Beräkningsgrund</summary><p>{selected.nutritionMethod}</p></details>}</div><div className="why"><h3>Varför det blir så gott</h3>{selected.why.map(x=><p key={x}>✓ {x}</p>)}</div></aside>}</section>
      <section className="community"><div><p className="kicker">MINA ANTECKNINGAR</p><h2>Smaka, minns, förbättra.</h2><p className="cookedStat">{(cooked[selected.id]?.count||0)>0?`Tillagad ${cooked[selected.id].count} ${cooked[selected.id].count===1?"gång":"gånger"}${cooked[selected.id].lastCookedAt?` · senast ${cooked[selected.id].lastCookedAt!.slice(0,10)}`:""}`:"Aldrig tillagad ännu"}</p></div><div className="recipeReactions"><div className="rating"><span>MITT BETYG</span><div>{[1,2,3,4,5].map(n=><button key={n} onClick={()=>rate(selected.id,n)} className={(ratings[selected.id]||0)>=n?"on":""} aria-label={`${n} stjärnor`}>★</button>)}</div></div><div className="favoriteControl"><span>SPARA SOM FAVORIT</span><FavoriteButton active={Boolean(favorites[selected.id])} onClick={()=>toggleFavorite(selected.id)}/></div></div><div className="actions"><button type="button" onClick={()=>markCookedToday(selected.id)}>Lagad idag ✓</button><button onClick={()=>setCommentOpen(true)}>Lägg till kommentar</button>{editorMode&&<button className="copyUpdate" onClick={copyUpdateContext} aria-live="polite">{copyState==="copied"?"Kopierat ✓":"Kopiera för uppdatering"}</button>}</div>{commentOpen&&<form onSubmit={submitNote}><label>Kommentar<textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Skriv din anteckning här…"/></label><div><button type="button" onClick={()=>setCommentOpen(false)}>Avbryt</button><button type="submit">Spara</button></div></form>}{editorMode&&copyState==="fallback"&&<div className="copyFallback"><label>Markera och kopiera texten till chatten<textarea readOnly value={updateRecipePrompt(selected)} onFocus={event=>event.currentTarget.select()}/></label></div>}{(notes[selected.id]||[]).length>0&&<div className="notes">{(notes[selected.id]||[]).map((n,i)=><div key={n.id??i} className={`noteItem ${n.status==="resolved"?"resolved":""}`}><p><span>{n.date}{n.status==="resolved"?" · Hanterad":""}</span>{n.text}</p><div className="noteActions"><button type="button" onClick={()=>updateNoteStatus(selected.id,i,n,n.status==="resolved"?"open":"resolved")}>{n.status==="resolved"?"Återöppna":"Markera klar"}</button><button type="button" onClick={()=>updateNoteStatus(selected.id,i,n,"deleted")}>Ta bort</button></div></div>)}</div>}</section>
      <button className="back" onClick={()=>selectRecipe(null)}>← Till receptarkivet</button>
    </article>}
    {handbookDrawer&&<HandbookDrawer section={handbookDrawer.section} entryId={handbookDrawer.id} defaultServings={defaultServings} onClose={()=>setHandbookDrawer(null)} onOpenFull={(sec,id)=>{setHandbookDrawer(null);openHandbook(sec,id);}}/>}
    <AudioSettingsModal open={audioOpen} onClose={()=>setAudioOpen(false)}/>
    <TimerOverview/><footer><b>LE CARNET DU NORD</b><SpotifyButton/></footer>
  </main>
}

