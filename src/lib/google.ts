import { GOOGLE_KEY } from "./config";
import type { Monument } from "./types";
import { fmtDist, toast } from "./util";

declare global {
  interface Window {
    __tpGoogleReady?: () => void;
    gm_authFailure?: () => void;
  }
}

let gPromise: Promise<typeof google> | null = null;

export function loadGoogle(): Promise<typeof google> {
  if (gPromise) return gPromise;
  gPromise = new Promise((resolve, reject) => {
    window.__tpGoogleReady = () => resolve(window.google);
    window.gm_authFailure = () => toast("Chiave Google Maps non valida o API non abilitate.", 6000);
    const p = new URLSearchParams({
      key: GOOGLE_KEY,
      libraries: "geometry",
      language: "it",
      region: "IT",
      v: "weekly",
      callback: "__tpGoogleReady",
    });
    const s = document.createElement("script");
    s.src = "https://maps.googleapis.com/maps/api/js?" + p.toString();
    s.async = true;
    s.onerror = () => {
      gPromise = null;
      reject(new Error("Google Maps non si è caricato"));
    };
    document.head.appendChild(s);
  });
  return gPromise;
}

/** Cerca un panorama Street View a ~dist metri dal bordo della zona d'arrivo. */
export async function findStart(m: Monument, dist: number) {
  const g = await loadGoogle();
  const sph = g.maps.geometry.spherical;
  const sv = new g.maps.StreetViewService();
  const origin = new g.maps.LatLng(m.lat, m.lng);
  const target = dist + m.radius;

  for (let i = 0; i < 20; i++) {
    const p = sph.computeOffset(origin, target, Math.random() * 360);
    const req: google.maps.StreetViewLocationRequest = {
      location: p,
      radius: Math.max(40, Math.min(200, dist * 0.2)),
      preference: g.maps.StreetViewPreference.NEAREST,
    };
    // prima solo panorami ufficiali Google, poi qualsiasi esterno
    if (i < 12) req.sources = [g.maps.StreetViewSource.GOOGLE];
    else req.sources = [g.maps.StreetViewSource.OUTDOOR];
    try {
      const { data } = await sv.getPanorama(req);
      const loc = data.location?.latLng;
      if (!loc) continue;
      const d = sph.computeDistanceBetween(loc, origin);
      if (d > m.radius + 30 && Math.abs(d - target) <= target * 0.35 + 40) {
        return { lat: loc.lat(), lng: loc.lng(), heading: Math.round(Math.random() * 360) };
      }
    } catch {
      /* nessun panorama qui, riprova */
    }
  }
  throw new Error("Non ho trovato Street View a quella distanza. Prova un'altra distanza o un altro monumento.");
}

export interface RouteResult {
  path: google.maps.LatLng[];
  distance: string;
  duration: string;
  steps: { html?: string; text?: string; dist?: string }[];
}

let routeMode: "directions" | "routes" | null = null;
let ds: google.maps.DirectionsService | null = null;

/** Percorso a piedi: prova DirectionsService (legacy), altrimenti Routes API. */
export async function computeWalkingRoute(from: google.maps.LatLng, to: google.maps.LatLngLiteral): Promise<RouteResult> {
  if (routeMode !== "routes") {
    try {
      const r = await viaDirections(from, to);
      routeMode = "directions";
      return r;
    } catch (e) {
      if (routeMode === "directions") throw e;
      console.warn("DirectionsService non disponibile, provo Routes API", e);
    }
  }
  const r = await viaRoutesApi(from, to);
  routeMode = "routes";
  return r;
}

async function viaDirections(from: google.maps.LatLng, to: google.maps.LatLngLiteral): Promise<RouteResult> {
  ds ??= new google.maps.DirectionsService();
  const r = await ds.route({ origin: from, destination: to, travelMode: google.maps.TravelMode.WALKING });
  const route = r.routes[0];
  const leg = route.legs[0];
  return {
    path: route.overview_path,
    distance: leg.distance?.text ?? "",
    duration: leg.duration?.text ?? "",
    steps: leg.steps.map((s) => ({ html: s.instructions, dist: s.distance?.text })),
  };
}

interface RoutesApiResp {
  routes?: {
    distanceMeters?: number;
    duration?: string;
    polyline: { encodedPolyline: string };
    legs?: { steps?: { distanceMeters?: number; navigationInstruction?: { instructions?: string } }[] }[];
  }[];
}

async function viaRoutesApi(from: google.maps.LatLng, to: google.maps.LatLngLiteral): Promise<RouteResult> {
  const resp = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": GOOGLE_KEY,
      "X-Goog-FieldMask":
        "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters",
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: from.lat(), longitude: from.lng() } } },
      destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
      travelMode: "WALK",
      languageCode: "it",
    }),
  });
  if (!resp.ok) throw new Error("Routes API: " + resp.status);
  const j = (await resp.json()) as RoutesApiResp;
  const route = j.routes?.[0];
  if (!route) throw new Error("Nessun percorso");
  const secs = parseInt(route.duration ?? "0", 10);
  return {
    path: google.maps.geometry.encoding.decodePath(route.polyline.encodedPolyline),
    distance: fmtDist(route.distanceMeters ?? 0),
    duration: secs ? Math.round(secs / 60) + " min" : "",
    steps: (route.legs?.[0]?.steps ?? [])
      .filter((s) => s.navigationInstruction?.instructions)
      .map((s) => ({ text: s.navigationInstruction!.instructions, dist: s.distanceMeters ? fmtDist(s.distanceMeters) : "" })),
  };
}
