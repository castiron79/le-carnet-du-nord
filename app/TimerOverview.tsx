"use client";
import {FormEvent,useState} from 'react';
import {formatTimer} from './step-timers.mjs';
import {quickTimerKey,retryTimerAction,timerAction,timerRemaining,useTimers} from './timer-store';

const QUICK_PRESETS=[3,5,10,15];

export default function TimerOverview(){
  const store=useTimers(), [expanded,setExpanded]=useState(false), [quickOpen,setQuickOpen]=useState(false);
  const [mins,setMins]=useState('8'), [label,setLabel]=useState('');
  const timers=store.view?.timers.filter(t=>t.status!=='ready')??[];
  const alarm=store.view?.alarms.find(a=>['pending','dispatching','active'].includes(a.status));

  function startQuick(minutes:number,customLabel?:string){
    const m=Math.max(1,Math.min(720,Math.round(minutes)));
    const key=quickTimerKey(customLabel?.trim()||`snabbtimer-${m}-min`,m);
    const existing=store.view?.timers.find(t=>t.key===key);
    void timerAction(key,'start',existing?.revision??0);
    setQuickOpen(false);
    setExpanded(true);
    setLabel('');
  }

  function submitQuick(e:FormEvent){
    e.preventDefault();
    const parsed=Number.parseFloat(mins.replace(',','.'));
    if(!Number.isFinite(parsed)||parsed<=0)return;
    startQuick(parsed,label);
  }

  const floatingOnly=!timers.length&&!alarm&&!store.error;
  return <section className={`timerOverview ${alarm?'isRinging':''} ${floatingOnly&&!quickOpen?'isCompact':''} ${floatingOnly&&quickOpen?'isFloatingQuick':''}`} aria-label="Gemensamma recepttimers">
    <div className="timerOverviewHeading">
      {(timers.length>0||alarm)&&<button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{timers.length?`${timers.length} ${timers.length===1?'timer':'timers'}`:'Timerlarm'} · {expanded?'Dölj':'Visa'}</button>}
      <button type="button" className="quickTimerBtn" aria-expanded={quickOpen} onClick={()=>setQuickOpen(v=>!v)}>{quickOpen?'✕ Stäng':'◷ + Snabbtimer'}</button>
      {alarm&&<button type="button" className="stopTimerAlarm" disabled={!store.online||Boolean(alarm.stop_requested)||store.busy.has(`alarm:${alarm.id}`)} onClick={()=>void timerAction(`alarm:${alarm.id}`,'stop_alarm',0,alarm.id)}>{alarm.stop_requested?'Stänger av larm…':'Stäng av larm'}</button>}
    </div>
    {quickOpen&&<div className="quickTimerPanel">
      <div className="quickPresets">{QUICK_PRESETS.map(m=><button key={m} type="button" disabled={!store.online} onClick={()=>startQuick(m)}>{m} min</button>)}</div>
      <form className="quickForm" onSubmit={submitQuick}>
        <input type="number" min={1} max={720} step={1} value={mins} onChange={e=>setMins(e.target.value)} aria-label="Minuter" placeholder="Min"/>
        <input type="text" maxLength={40} value={label} onChange={e=>setLabel(e.target.value)} aria-label="Etikett (valfritt)" placeholder="Etikett (t.ex. Vila kött)"/>
        <button type="submit" disabled={!store.online}>Starta</button>
      </form>
      {!store.online&&<p role="status">Snabbtimern kräver kontakt med Green.</p>}
    </div>}
    {!store.online&&(timers.length>0||alarm)&&<p role="status">Ingen kontakt med Green. Startade timers fortsätter där.</p>}
    {store.error&&<p role="status">{store.error}</p>}
    {store.view?.health.delivery&& !['active','stopped'].includes(store.view.health.delivery)&&<p role="status">{store.view.health.delivery==='interrupted'?'Larmets uppspelning kunde inte bekräftas. Kontrollera HA:s notis.':store.view.health.delivery}</p>}
    {[...store.unresolved].map(key=><button key={key} type="button" disabled={!store.online||store.busy.has(key)} onClick={()=>retryTimerAction(key)}>Försök samma kommando igen</button>)}
    {(expanded||alarm)&&timers.length>0&&<ul>{timers.map(timer=><li key={timer.key}>
      <div><strong>{timer.title}</strong><span>{timer.label} · {timer.status==='done'?'Tiden är ute':formatTimer(timerRemaining(timer,store.now))}{timer.status==='paused'?' · pausad':''}</span></div>
      <button type="button" disabled={!store.online||store.busy.has(timer.key)} onClick={()=>void timerAction(timer.key,timer.status==='done'?'reset':'cancel',timer.revision)}>{timer.status==='done'?'Återställ':'Avbryt'}</button>
    </li>)}</ul>}
  </section>;
}
