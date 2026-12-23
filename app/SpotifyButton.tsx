"use client";

import { useEffect, useRef, useState } from "react";

type Playback = "playing" | "paused" | "unavailable" | "disabled";

export default function SpotifyButton() {
  const [state, setState] = useState<Playback>("disabled");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const refresh = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    let mounted = true;
    let sequence = 0;
    let timer: number | null = null;
    const controller = new AbortController();

    const stopPolling = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
    };

    const update = async () => {
      const request = ++sequence;
      try {
        const response = await fetch("api/spotify", { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!mounted || request !== sequence) return;
        if (data.enabled === false || data.state === "disabled") {
          setState("disabled");
          stopPolling();
          return;
        }
        setState(data.state === "playing" || data.state === "paused" ? data.state : "unavailable");
        if (timer === null) {
          timer = window.setInterval(visible, 5000);
          window.addEventListener("focus", visible);
          document.addEventListener("visibilitychange", visible);
        }
      } catch {
        if (mounted && request === sequence && timer !== null) setState("unavailable");
      }
    };

    const visible = () => { if (!document.hidden) void update(); };
    refresh.current = update;
    void update();

    return () => {
      mounted = false;
      controller.abort();
      stopPolling();
    };
  }, []);

  async function toggle() {
    if (locked.current || state === "unavailable" || state === "disabled") return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("api/spotify", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Carnet-Request": "1" },
        body: JSON.stringify({ action: state === "playing" ? "pause" : "play" }),
        signal: AbortSignal.timeout(40000),
      });
      if (!response.ok) throw new Error();
    } catch {
      setError("Kunde inte styra Spotify. Starta manuellt och försök igen.");
    } finally {
      await refresh.current();
      locked.current = false;
      setBusy(false);
    }
  }

  if (state === "disabled") return null;

  const label = state === "playing" ? "Pausa Spotify" : state === "paused" ? "Spela Spotify" : "Spotify är inte tillgängligt. Starta manuellt.";
  return <div className="spotifyControl">
    <button type="button" className="spotifyButton" onClick={toggle} disabled={busy || state === "unavailable"} aria-label={label} title={label} aria-busy={busy}>
      <span>Spotify</span><img src={`spotify-icons/${state === "playing" ? "pause" : state === "paused" ? "play" : "unavailable"}.png`} alt="" aria-hidden="true" />
    </button>
    {error && <span className="spotifyError" role="status">{error}</span>}
  </div>;
}
