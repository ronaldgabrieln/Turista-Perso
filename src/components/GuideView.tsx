import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { computeWalkingRoute, loadGoogle, type RouteResult } from "../lib/google";
import { monumentOf } from "../lib/monuments";
import type { RoomApi } from "../lib/useRoom";
import { MY_ID, debounce, fmtDist, toast, useElapsed } from "../lib/util";
import { Compass } from "./Home";

function arrowIcon(heading: number | null | undefined): google.maps.Symbol {
  return {
    path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
    scale: 7,
    rotation: heading ?? 0,
    fillColor: "#1d4ed8",
    fillOpacity: 1,
    strokeColor: "#ffffff",
    strokeWeight: 2.5,
    anchor: new google.maps.Point(0, 2.6),
  };
}

export default function GuideView({ api }: { api: RoomApi }) {
  const room = api.room!;
  const m = monumentOf(room);
  const host = room.host_id === MY_ID;
  const elapsed = useElapsed(room.started_at, room.won_at);
  const tourist = api.players.find((p) => p.id === room.tourist_id);

  const mapDiv = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const touristMk = useRef<google.maps.Marker | null>(null);
  const routeLine = useRef<google.maps.Polyline | null>(null);
  const lastRouteFrom = useRef<google.maps.LatLng | null>(null);
  const follow = useRef(false);
  const roundRef = useRef(room.round);

  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeErr, setRouteErr] = useState(false);
  const [air, setAir] = useState<number | null>(null);

  const fitAll = useCallback(() => {
    const map = mapRef.current;
    const t = touristMk.current?.getPosition();
    if (!map || !t) return;
    follow.current = false;
    const b = new google.maps.LatLngBounds();
    b.extend(t);
    b.extend({ lat: m.lat, lng: m.lng });
    map.fitBounds(b, 70);
  }, [m]);

  const scheduleRoute = useMemo(
    () =>
      debounce((p: google.maps.LatLng) => {
        if (lastRouteFrom.current && google.maps.geometry.spherical.computeDistanceBetween(p, lastRouteFrom.current) < 12) return;
        lastRouteFrom.current = p;
        computeWalkingRoute(p, { lat: m.lat, lng: m.lng })
          .then((res) => {
            if (roundRef.current !== room.round) return;
            routeLine.current?.setPath(res.path);
            setRoute(res);
            setRouteErr(false);
          })
          .catch((e) => {
            console.error(e);
            setRouteErr(true);
          });
      }, 600),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m],
  );

  const onTouristPos = useCallback(
    (lat: number, lng: number, heading: number | null, moved: boolean) => {
      const mk = touristMk.current;
      if (!mk) return;
      const p = new google.maps.LatLng(lat, lng);
      mk.setPosition(p);
      mk.setIcon(arrowIcon(heading));
      if (!moved) return;
      setAir(Math.max(0, google.maps.geometry.spherical.computeDistanceBetween(p, { lat: m.lat, lng: m.lng }) - m.radius));
      if (follow.current) mapRef.current?.panTo(p);
      scheduleRoute(p);
    },
    [m, scheduleRoute],
  );

  // crea mappa e marker
  useEffect(() => {
    let alive = true;
    loadGoogle()
      .then((g) => {
        if (!alive || !mapDiv.current) return;
        const mPos = { lat: m.lat, lng: m.lng };
        const map = new g.maps.Map(mapDiv.current, {
          center: mPos,
          zoom: 16,
          streetViewControl: false, // le guide non possono sbirciare Street View
          fullscreenControl: false,
          mapTypeControl: true,
          mapTypeControlOptions: { position: g.maps.ControlPosition.TOP_RIGHT },
          gestureHandling: "greedy",
          clickableIcons: true,
        });
        mapRef.current = map;
        map.addListener("dragstart", () => (follow.current = false));

        routeLine.current = new g.maps.Polyline({ map, strokeColor: "#2563eb", strokeOpacity: 0.85, strokeWeight: 6 });
        new g.maps.Circle({
          map, center: mPos, radius: m.radius,
          strokeColor: "#1d4ed8", strokeOpacity: 0.6, strokeWeight: 2, fillColor: "#3b82f6", fillOpacity: 0.12,
        });
        new g.maps.Marker({
          map, position: mPos, title: m.name, zIndex: 5,
          label: { text: m.emoji, fontSize: "18px" },
          icon: { path: g.maps.SymbolPath.CIRCLE, scale: 15, fillColor: "#ffffff", fillOpacity: 1, strokeColor: "#1d4ed8", strokeWeight: 3 },
        });
        if (room.start_lat != null && room.start_lng != null) {
          new g.maps.Marker({
            map, position: { lat: room.start_lat, lng: room.start_lng }, title: "Partenza",
            icon: { path: g.maps.SymbolPath.CIRCLE, scale: 5, fillColor: "#ffffff", fillOpacity: 1, strokeColor: "#1d4ed8", strokeWeight: 2 },
          });
        }
        const tLat = room.tourist_lat ?? room.start_lat!;
        const tLng = room.tourist_lng ?? room.start_lng!;
        touristMk.current = new g.maps.Marker({
          map, position: { lat: tLat, lng: tLng }, icon: arrowIcon(room.tourist_heading), title: "Turista", zIndex: 10,
        });
        setReady(true);
        fitAll();
        onTouristPos(tLat, tLng, room.tourist_heading, true);
      })
      .catch((e: Error) => toast(e.message, 5000));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // posizione live (broadcast)
  useEffect(
    () =>
      api.subscribePos((msg) => {
        if (msg.round === roundRef.current) onTouristPos(msg.lat, msg.lng, msg.heading, msg.moved);
      }),
    [api.subscribePos, onTouristPos],
  );

  // posizione salvata nel DB (per chi entra a metà o se il broadcast si perde)
  useEffect(() => {
    if (ready && room.tourist_lat != null && room.tourist_lng != null)
      onTouristPos(room.tourist_lat, room.tourist_lng, room.tourist_heading, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, room.tourist_lat, room.tourist_lng]);

  const centerOnTourist = () => {
    follow.current = true;
    const p = touristMk.current?.getPosition();
    const map = mapRef.current;
    if (p && map) {
      map.panTo(p);
      if ((map.getZoom() ?? 0) < 17) map.setZoom(18);
    }
  };

  const end = () => {
    if (confirm("Terminare la partita e tornare alla stanza?")) void api.updateRoom({ status: "lobby" });
  };

  return (
    <main className="screen game guide">
      <aside className="panel">
        <div className="brand-mini">
          <Compass className="compass-mini" /> Turista <em>perso</em> <span className="pill">Guida</span>
        </div>
        <div className="dest-card">
          <span className="muted">Destinazione</span>
          <strong>{m.name}</strong>
          <span className="muted">
            {m.city} · turista: {tourist?.name ?? "—"}
          </span>
        </div>
        <div className="stats">
          <div>
            <span className="muted">A piedi</span>
            <strong>{route ? route.distance : "—"}</strong>
            {route?.duration && <span className="muted">{route.duration}</span>}
          </div>
          <div>
            <span className="muted">In linea d'aria</span>
            <strong>{air != null ? fmtDist(air) : "—"}</strong>
          </div>
          <div>
            <span className="muted">Tempo</span>
            <strong>{elapsed}</strong>
          </div>
        </div>
        <div className="map-actions">
          <button className="btn outline small" onClick={centerOnTourist}>
            ◎ Centra sul turista
          </button>
          <button className="btn outline small" onClick={fitAll}>
            ⤢ Vedi tutto
          </button>
        </div>
        <h3>Percorso consigliato</h3>
        <ol className="steps">
          {routeErr ? (
            <li className="empty">Percorso non disponibile. Abilita Directions API o Routes API nella tua chiave.</li>
          ) : !route ? (
            <li className="empty">Calcolo il percorso…</li>
          ) : route.steps.length === 0 ? (
            <li className="empty">Quasi arrivato!</li>
          ) : (
            route.steps.map((s, i) => (
              <li key={i}>
                {s.html ? <span dangerouslySetInnerHTML={{ __html: s.html }} /> : s.text}
                {s.dist && <div>{s.dist}</div>}
              </li>
            ))
          )}
        </ol>
        <div className="panel-foot">
          <span className="muted">
            Stanza <strong>{room.code}</strong>
          </span>
          {host && (
            <button className="btn ghost small" onClick={end}>
              Termina partita
            </button>
          )}
        </div>
      </aside>
      <div ref={mapDiv} className="map" />
    </main>
  );
}
