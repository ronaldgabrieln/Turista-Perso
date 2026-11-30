import { useCallback, useEffect, useState } from "react";
import Home from "./components/Home";
import Lobby from "./components/Lobby";
import TouristView from "./components/TouristView";
import GuideView from "./components/GuideView";
import WonOverlay from "./components/WonOverlay";
import Toaster from "./components/Toaster";
import { configured } from "./lib/config";
import { loadGoogle } from "./lib/google";
import { supabase } from "./lib/supabase";
import { useRoom, type Session } from "./lib/useRoom";
import { MY_ID, storage, toast } from "./lib/util";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const genCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");

function restoreSession(): Session | null {
  const code = storage.get("tp_room", true);
  const name = storage.get("tp_name");
  return code && name ? { code, name } : null;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(restoreSession);
  const [busy, setBusy] = useState(false);

  const leave = useCallback(() => {
    storage.del("tp_room", true);
    setSession(null);
  }, []);

  const api = useRoom(session, leave);
  const { room } = api;

  useEffect(() => {
    if (configured) loadGoogle().catch(() => {}); // precarica
  }, []);

  const enter = (code: string, name: string) => {
    storage.set("tp_room", code, true);
    storage.set("tp_name", name);
    setSession({ code, name });
  };

  const create = async (name: string) => {
    setBusy(true);
    try {
      for (let i = 0; i < 5; i++) {
        const code = genCode();
        const { error } = await supabase.from("rooms").insert({ code, host_id: MY_ID, tourist_id: MY_ID });
        if (!error) return enter(code, name);
        if (error.code !== "23505") return toast("Impossibile creare la stanza: " + error.message, 5000);
      }
      toast("Riprova, per favore.");
    } finally {
      setBusy(false);
    }
  };

  if (!configured) {
    return (
      <main className="screen center">
        <div className="card narrow">
          <h2>Configurazione mancante</h2>
          <p>
            Copia <code>.env.example</code> come <code>.env</code> e inserisci la chiave di Google Maps e i dati di
            Supabase, poi riavvia <code>npm run dev</code>.
          </p>
        </div>
      </main>
    );
  }

  let content;
  if (!session) {
    content = <Home busy={busy} onCreate={create} onJoin={enter} />;
  } else if (!room) {
    content = (
      <div className="overlay light">
        <div className="spinner" />
        <p>Entro nella stanza…</p>
      </div>
    );
  } else if (room.status === "lobby") {
    content = <Lobby api={api} onLeave={leave} />;
  } else {
    const isTourist = room.tourist_id === MY_ID;
    content = (
      <>
        {isTourist ? (
          <TouristView key={"t" + room.round} api={api} />
        ) : (
          <GuideView key={"g" + room.round} api={api} />
        )}
        {room.status === "won" && <WonOverlay api={api} />}
      </>
    );
  }

  return (
    <>
      {content}
      <Toaster />
    </>
  );
}
