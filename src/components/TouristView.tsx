import { useEffect, useRef } from "react";
import { loadGoogle } from "../lib/google";
import { monumentOf } from "../lib/monuments";
import type { RoomApi } from "../lib/useRoom";
import { MY_ID, debounce, throttle, toast, useElapsed } from "../lib/util";

export default function TouristView({ api }: { api: RoomApi }) {
  const room = api.room!;
  const m = monumentOf(room);
  const host = room.host_id === MY_ID;
  const divRef = useRef<HTMLDivElement>(null);
  const panoRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const roomRef = useRef(room);
  roomRef.current = room;
  const apiRef = useRef(api);
  apiRef.current = api;
  const wonSent = useRef(false);
  const elapsed = useElapsed(room.started_at, room.won_at);

  useEffect(() => {
    let alive = true;
    const listeners: google.maps.MapsEventListener[] = [];

    loadGoogle()
      .then((g) => {
        if (!alive || !divRef.current) return;
        const r = roomRef.current;
        const pano = new g.maps.StreetViewPanorama(divRef.current, {
          position: { lat: r.tourist_lat ?? r.start_lat!, lng: r.tourist_lng ?? r.start_lng! },
          pov: { heading: r.tourist_heading ?? 0, pitch: 0 },
          zoom: 0,
          // niente indirizzi né nomi delle strade: il turista è davvero perso
          addressControl: false,
          showRoadLabels: false,
          fullscreenControl: false,
          motionTracking: false,
          motionTrackingControl: false,
          enableCloseButton: false,
          imageDateControl: false,
          clickToGo: true,
          linksControl: true,
          panControl: true,
          zoomControl: true,
        });
        panoRef.current = pano;

        const publish = (moved: boolean) => {
          const p = pano.getPosition();
          if (!p) return;
          apiRef.current.sendPos({ round: roomRef.current.round, lat: p.lat(), lng: p.lng(), heading: pano.getPov().heading, moved });
        };
        const sendPov = throttle(() => publish(false), 150);
        const saveDb = debounce((lat: number, lng: number, heading: number) => {
          if (roomRef.current.status === "playing")
            void apiRef.current.updateRoom({ tourist_lat: lat, tourist_lng: lng, tourist_heading: heading });
        }, 700);

        listeners.push(
          pano.addListener("position_changed", () => {
            const p = pano.getPosition();
            if (!p) return;
            publish(true);
            saveDb(p.lat(), p.lng(), pano.getPov().heading);

            // arrivato?
            const cur = roomRef.current;
            if (wonSent.current || cur.status !== "playing") return;
            const d = g.maps.geometry.spherical.computeDistanceBetween(p, { lat: m.lat, lng: m.lng });
            if (d <= m.radius) {
              wonSent.current = true;
              void apiRef.current.updateRoom({
                status: "won",
                won_at: new Date().toISOString(),
                tourist_lat: p.lat(),
                tourist_lng: p.lng(),
              });
            }
          }),
          pano.addListener("pov_changed", sendPov),
        );
      })
      .catch((e: Error) => toast(e.message, 5000));

    return () => {
      alive = false;
      listeners.forEach((l) => l.remove());
      panoRef.current = null;
    };
    // montato una volta per round (key in App)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetPos = () => {
    if (room.start_lat != null && room.start_lng != null) panoRef.current?.setPosition({ lat: room.start_lat, lng: room.start_lng });
  };

  const end = () => {
    if (confirm("Terminare la partita e tornare alla stanza?")) void api.updateRoom({ status: "lobby" });
  };

  return (
    <main className="screen game">
      <div ref={divRef} className="pano" />
      <div className="hud hud-top">
        <div className="hud-chip">
          <span className="muted">Destinazione</span>
          <strong>
            {m.name} · {m.city}
          </strong>
        </div>
        <div className="hud-chip">
          <span className="muted">Tempo</span>
          <strong>{elapsed}</strong>
        </div>
        <div className="hud-chip">
          <span className="muted">Stanza</span>
          <strong>{room.code}</strong>
        </div>
      </div>
      <div className="hud hud-bottom">
        <div className="hint">🗣️ Descrivi ciò che vedi alle tue guide. Non hai la mappa!</div>
        <button className="btn white" onClick={resetPos}>
          ↺ Torna alla partenza
        </button>
        {host && (
          <button className="btn white" onClick={end}>
            Termina
          </button>
        )}
      </div>
    </main>
  );
}
