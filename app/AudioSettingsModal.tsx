"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type AudioDevice = { entity_id: string; name: string; available: boolean };

function AudioSettingsDialog({ onClose }: { onClose: () => void }) {
  const [devices, setDevices] = useState<AudioDevice[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [volume, setVolume] = useState(45);
  const [haAvailable, setHaAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const testingRef = useRef(false);

  useEffect(() => { testingRef.current = testing; }, [testing]);

  const stopPreview = () => {
    if (!testingRef.current) return;
    testingRef.current = false;
    setTesting(false);
    fetch("api/audio", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Carnet-Request": "1" },
      body: JSON.stringify({ action: "stop_test" }),
    }).catch(() => {});
  };

  const handleClose = () => {
    stopPreview();
    onClose();
  };

  useEffect(() => {
    let active = true;
    fetch("api/audio", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        if (!active) return;
        setDevices(Array.isArray(data.devices) ? data.devices : []);
        setSelected(Array.isArray(data.speakers) ? data.speakers : []);
        setVolume(typeof data.volume === "number" ? data.volume : 45);
        setHaAvailable(Boolean(data.haAvailable));
      })
      .catch(() => {
        if (!active) return;
        setHaAvailable(false);
        setError("Kunde inte läsa högtalarlistan från Home Assistant.");
      })
      .finally(() => { if (active) setLoading(false); });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") handleClose(); };
    document.addEventListener("keydown", onKey);
    return () => { active = false; document.removeEventListener("keydown", onKey); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleDevices = useMemo(() => {
    const q = filter.trim().toLocaleLowerCase("sv");
    if (!q) return devices;
    return devices.filter((d) => `${d.name} ${d.entity_id}`.toLocaleLowerCase("sv").includes(q));
  }, [devices, filter]);

  const toggleDevice = (eid: string) => {
    setSelected((cur) => (cur.includes(eid) ? cur.filter((x) => x !== eid) : cur.length < 16 ? [...cur, eid] : cur));
    setNotice("");
  };

  async function toggleTest() {
    setError("");
    setNotice("");
    if (testing) {
      stopPreview();
      return;
    }
    if (!selected.length) return;
    setTesting(true);
    try {
      const res = await fetch("api/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Carnet-Request": "1" },
        body: JSON.stringify({ action: "test", speakers: selected, volume }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Kunde inte provspela larmet.");
      setNotice("Provljud spelas upp (stoppas automatiskt efter 10 s).");
    } catch (e) {
      setTesting(false);
      setError(e instanceof Error ? e.message : "Kunde inte provspela larmet.");
    }
  }

  async function save() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("api/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Carnet-Request": "1" },
        body: JSON.stringify({ action: "save", speakers: selected, volume }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Kunde inte spara ljudinställningarna.");
      setNotice("Sparat ✓");
      window.setTimeout(handleClose, 450);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kunde inte spara ljudinställningarna.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="audioModalBackdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) handleClose(); }}>
      <div className="audioModal paper" role="dialog" aria-modal="true" aria-labelledby="audio-modal-title">
        <div className="audioModalHead">
          <div>
            <p className="kicker">TIMERLARM · HOME ASSISTANT</p>
            <h2 id="audio-modal-title">Ljud &amp; högtalare</h2>
          </div>
          <button type="button" className="audioCloseBtn" onClick={handleClose} aria-label="Stäng ljudinställningar">✕ Stäng</button>
        </div>
        <p className="audioModalIntro">Kryssa i en eller flera Home Assistant-högtalare (t.ex. både kök och vardagsrum) som ska spela upp signalen samtidigt när en recepttimer går ut. Lämnar du listan tom fungerar alla timers tyst och visuellt på skärmen.</p>
        {!haAvailable && !loading && <p className="audioNotice" role="status">Home Assistant-enheter kan väljas när sajten körs i Home Assistant.</p>}
        {devices.length > 6 && (
          <input className="audioFilter" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrera högtalare…" aria-label="Filtrera högtalare" />
        )}
        <div className="audioListHead">
          <span className="kicker">VALBARA HÖGTALARE ({selected.length} VALDA)</span>
          {selected.length > 0 && <button type="button" className="audioClearBtn" onClick={() => setSelected([])}>Avmarkera alla</button>}
        </div>
        <div className="audioDeviceList">
          {loading ? <p className="audioEmpty">Läser enheter från Home Assistant…</p> : visibleDevices.length ? visibleDevices.map((d) => {
            const checked = selected.includes(d.entity_id);
            return (
              <label key={d.entity_id} className={`audioDeviceRow${checked ? " active" : ""}`}>
                <input type="checkbox" checked={checked} onChange={() => toggleDevice(d.entity_id)} />
                <span className="audioDeviceInfo"><b>{d.name}</b><small>{d.entity_id}</small></span>
                <span className={`audioAvail${d.available ? " on" : ""}`}>{d.available ? "Tillgänglig" : "Ej tillgänglig"}</span>
              </label>
            );
          }) : <p className="audioEmpty">Inga högtalare hittades.</p>}
        </div>
        <label className="audioVolRow">
          <span>LARMVOLYM</span>
          <input type="range" min={5} max={100} step={5} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
          <b>{volume} %</b>
        </label>
        {notice && <p className="audioFeedback ok" role="status">{notice}</p>}
        {error && <p className="audioFeedback err" role="alert">{error}</p>}
        <div className="audioModalFoot">
          <button type="button" className="audioTestBtn" onClick={toggleTest} disabled={saving || (!testing && (!selected.length || !haAvailable))}>{testing ? "Stoppa provljud" : "Provspela larm"}</button>
          <button type="button" className="audioSaveBtn" onClick={save} disabled={saving || loading}>{saving ? "Sparar…" : "Spara"}</button>
        </div>
      </div>
    </div>
  );
}

export default function AudioSettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <AudioSettingsDialog onClose={onClose} />;
}
