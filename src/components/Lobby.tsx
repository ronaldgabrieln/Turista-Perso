import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { findStart } from "../lib/google";
import { DISTANCES, MONUMENTS } from "../lib/monuments";
import type { RoomApi } from "../lib/useRoom";
import { MY_ID, debounce, fmtDist, storage, toast } from "../lib/util";

interface Props {
  api: RoomApi;
  onLeave: () => void;
}

const CHOICES = [{ id: -1, name: "Casuale", city: "Sorpresa!", emoji: "🎲" }, ...MONUMENTS];
const TICKS = ["100", "200", "300", "500", "750", "1k", "1,5k", "2k"];

export default function Lobby({ api, onLeave }: Props) {
  const { room, players: livePlayers, updateRoom } = api;
  const r = room!;
  const host = r.host_id === MY_ID;
  const [starting, setStarting] = useState(false);

  const players = livePlayers.length ? livePlayers : [{ id: MY_ID, name: storage.get("tp_name") ?? "Tu", at: 0 }];

  // slider: valore locale mentre si trascina, poi salvato con debounce
  const roomIdx = Math.max(0, DISTANCES.indexOf(r.distance));
  const [sliderIdx, setSliderIdx] = useState(roomIdx);
  const dragging = useRef(false);
  useEffect(() => {
    if (!dragging.current) setSliderIdx(roomIdx);
  }, [roomIdx]);
  const pushDist = useMemo(
    () =>
      debounce((v: number) => {
        dragging.current = false;
        void updateRoom({ distance: v });
      }, 300),
    [updateRoom],
  );

  // se il turista scelto non è più nella stanza, il creatore ne sceglie un altro
  useEffect(() => {
    if (!host || !livePlayers.length) return;
    if (!livePlayers.some((p) => p.id === r.tourist_id)) {
      const pick = livePlayers.find((p) => p.id !== MY_ID) ?? livePlayers[0];
      void updateRoom({ tourist_id: pick.id });
    }
  }, [host, livePlayers, r.tourist_id, updateRoom]);

  const tourist = players.find((p) => p.id === r.tourist_id);

  const start = async () => {
    if (livePlayers.length < 2 && !confirm("Sei da solo nella stanza. Vuoi iniziare comunque?")) return;
    setStarting(true);
    try {
      const mId = r.monument_choice >= 0 ? r.monument_choice : Math.floor(Math.random() * MONUMENTS.length);
      const s = await findStart(MONUMENTS[mId], DISTANCES[sliderIdx]);
      await updateRoom({
        status: "playing",
        monument_id: mId,
        distance: DISTANCES[sliderIdx],
        round: (r.round ?? 0) + 1,
        start_lat: s.lat,
        start_lng: s.lng,
        tourist_lat: s.lat,
        tourist_lng: s.lng,
        tourist_heading: s.heading,
        started_at: new Date().toISOString(),
        won_at: null,
      });
    } catch (e) {
      console.error(e);
      toast(e instanceof Error ? e.message : "Errore nell'avvio", 5000);
    } finally {
      setStarting(false);
    }
  };

  const joinUrl = `${window.location.origin}${window.location.pathname}?join=${r.code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(r.code);
      toast("Codice copiato!");
    } catch {
      toast("Codice: " + r.code);
    }
  };

  return (
    <main className="screen lobby">
      <header className="topbar">
        <div className="brand-mini">
          Turista <em>perso</em>
        </div>
        <button className="btn ghost" onClick={onLeave}>
          Esci
        </button>
      </header>

      <div className="lobby-grid">
        <section className="card">
          <h2>Impostazioni</h2>

          <div className="field">
            <label>Destinazione</label>
            <div className="monument-list">
              {CHOICES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={"monument" + (m.id === r.monument_choice ? " selected" : "")}
                  disabled={!host}
                  onClick={() => updateRoom({ monument_choice: m.id })}
                >
                  <span className="m-emoji">{m.emoji}</span>
                  <strong>{m.name}</strong>
                  <span>{m.city}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>
              Distanza di partenza: <strong>{fmtDist(DISTANCES[sliderIdx])}</strong>
            </label>
            <input
              type="range"
              min={0}
              max={DISTANCES.length - 1}
              step={1}
              value={sliderIdx}
              disabled={!host}
              onChange={(e) => {
                const i = +e.target.value;
                dragging.current = true;
                setSliderIdx(i);
                pushDist(DISTANCES[i]);
              }}
            />
            <div className="ticks">
              {TICKS.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Chi è il turista perso?</label>
            {host ? (
              <select value={r.tourist_id ?? ""} onChange={(e) => updateRoom({ tourist_id: e.target.value })}>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.id === MY_ID ? " (tu)" : ""}
                  </option>
                ))}
              </select>
            ) : (
              <p className="readonly">{tourist ? (tourist.id === MY_ID ? "Tu! 🧭" : tourist.name) : "—"}</p>
            )}
          </div>

          {host ? (
            <button className="btn primary big full" disabled={starting} onClick={start}>
              {starting ? "Cerco un punto in Street View…" : "Inizia la partita"}
            </button>
          ) : (
            <p className="muted center-text">In attesa che il creatore avvii la partita…</p>
          )}
        </section>

        <section className="card invite">
          <span className="muted">Codice stanza</span>
          <button className="room-code" title="Copia il codice" onClick={copy}>
            {r.code}
          </button>
          <div className="qr">
            <QRCodeSVG value={joinUrl} size={168} fgColor="#12379a" bgColor="#ffffff" level="M" marginSize={0} />
          </div>
          <span className="muted">Scansiona per entrare nella stanza</span>
        </section>

        <section className="card">
          <h2>
            Giocatori <span className="pill">{players.length}</span>
          </h2>
          <ul className="player-list">
            {players.map((p) => (
              <li key={p.id}>
                <span className="avatar">{(p.name[0] ?? "?").toUpperCase()}</span>
                <span>
                  {p.name}
                  {p.id === MY_ID ? " (tu)" : ""}
                </span>
                <span className="tags">
                  {p.id === r.host_id && <span className="tag">Creatore</span>}
                  {p.id === r.tourist_id ? <span className="tag tourist">Turista</span> : <span className="tag">Guida</span>}
                </span>
              </li>
            ))}
          </ul>
          <div className="howto">
            <h3>Come si gioca</h3>
            <ol>
              <li>
                <strong>Il turista</strong> vede solo Street View e descrive ciò che vede:{" "}
                <em>«Vedo una chiesa a destra e una farmacia.»</em>
              </li>
              <li>
                <strong>Le guide</strong> vedono la mappa, la posizione del turista e il percorso, e danno indicazioni:{" "}
                <em>«Gira a sinistra dopo la farmacia.»</em>
              </li>
              <li>Vincete quando il turista arriva al monumento!</li>
            </ol>
          </div>
        </section>
      </div>

      {starting && (
        <div className="overlay light">
          <div className="spinner" />
          <p>Cerco un punto di partenza in Street View…</p>
        </div>
      )}
    </main>
  );
}
