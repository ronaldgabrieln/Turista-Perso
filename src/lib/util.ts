import { useEffect, useState } from "react";

export const fmtDist = (m: number) =>
  m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1).replace(".", ",") + " km" : Math.round(m) + " m";

export const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};

export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...a: A) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export function throttle<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  let last = 0;
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...a: A) => {
    const now = Date.now();
    clearTimeout(t);
    if (now - last >= ms) {
      last = now;
      fn(...a);
    } else {
      t = setTimeout(() => {
        last = Date.now();
        fn(...a);
      }, ms - (now - last));
    }
  };
}

export const storage = {
  get(k: string, session = false) {
    try { return (session ? sessionStorage : localStorage).getItem(k); } catch { return null; }
  },
  set(k: string, v: string, session = false) {
    try { (session ? sessionStorage : localStorage).setItem(k, v); } catch { /* ignore */ }
  },
  del(k: string, session = false) {
    try { (session ? sessionStorage : localStorage).removeItem(k); } catch { /* ignore */ }
  },
};

/** id del giocatore: uno per scheda del browser (così si può provare con più schede) */
export const MY_ID: string = (() => {
  let id = storage.get("tp_id", true);
  if (!id) {
    id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    storage.set("tp_id", id, true);
  }
  return id;
})();

/** Timer mm:ss da started_at fino a ora (o fino a end se dato) */
export function useElapsed(start: string | null, end: string | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (end) return;
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [end]);
  if (!start) return "0:00";
  return fmtTime((end ? new Date(end).getTime() : now) - new Date(start).getTime());
}

// ---- toast minimale (pub/sub) ----
type ToastFn = (msg: string, ms?: number) => void;
let toastImpl: ToastFn = (m) => console.log(m);
export const toast: ToastFn = (m, ms) => toastImpl(m, ms);
export const setToastImpl = (fn: ToastFn) => { toastImpl = fn; };
