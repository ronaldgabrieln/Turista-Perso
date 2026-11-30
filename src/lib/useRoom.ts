import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { Player, PosMsg, Room } from "./types";
import { MY_ID, toast } from "./util";

export interface Session {
  code: string;
  name: string;
}

export function useRoom(session: Session | null, onGone: () => void) {
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const chRef = useRef<RealtimeChannel | null>(null);
  const posListeners = useRef(new Set<(m: PosMsg) => void>());
  const onGoneRef = useRef(onGone);
  onGoneRef.current = onGone;

  const code = session?.code;
  const name = session?.name;

  useEffect(() => {
    if (!code || !name) return;
    let cancelled = false;

    (async () => {
      const { data, error } = await supabase.from("rooms").select("*").eq("code", code).maybeSingle();
      if (cancelled) return;
      if (error) {
        toast("Errore: " + error.message, 5000);
        onGoneRef.current();
        return;
      }
      if (!data) {
        toast("Stanza non trovata. Controlla il codice.");
        onGoneRef.current();
        return;
      }
      setRoom(data as Room);

      const ch = supabase.channel("room-" + code, {
        config: { presence: { key: MY_ID }, broadcast: { self: false } },
      });
      chRef.current = ch;

      ch.on("presence", { event: "sync" }, () => {
        const st = ch.presenceState<{ name: string; at: number }>();
        setPlayers(
          Object.entries(st)
            .map(([id, arr]) => ({ id, name: arr[0]?.name ?? "?", at: arr[0]?.at ?? 0 }))
            .sort((a, b) => a.at - b.at),
        );
      })
        .on("broadcast", { event: "pos" }, ({ payload }) => {
          posListeners.current.forEach((fn) => fn(payload as PosMsg));
        })
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "rooms", filter: "code=eq." + code },
          (p) => setRoom(p.new as Room),
        )
        .on(
          "postgres_changes",
          { event: "DELETE", schema: "public", table: "rooms", filter: "code=eq." + code },
          () => {
            toast("La stanza è stata chiusa.");
            onGoneRef.current();
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") void ch.track({ name, at: Date.now() });
          if (status === "CHANNEL_ERROR") toast("Problema con la connessione in tempo reale.");
        });
    })();

    return () => {
      cancelled = true;
      if (chRef.current) void supabase.removeChannel(chRef.current);
      chRef.current = null;
      setRoom(null);
      setPlayers([]);
    };
  }, [code, name]);

  const updateRoom = useCallback(
    async (patch: Partial<Room>) => {
      if (!code) return;
      setRoom((r) => (r ? { ...r, ...patch } : r)); // ottimistico
      const { error } = await supabase.from("rooms").update(patch).eq("code", code);
      if (error) {
        console.error(error);
        toast("Errore di rete: " + error.message);
      }
    },
    [code],
  );

  const sendPos = useCallback((m: PosMsg) => {
    void chRef.current?.send({ type: "broadcast", event: "pos", payload: m });
  }, []);

  const subscribePos = useCallback((fn: (m: PosMsg) => void) => {
    posListeners.current.add(fn);
    return () => {
      posListeners.current.delete(fn);
    };
  }, []);

  return { room, players, updateRoom, sendPos, subscribePos };
}

export type RoomApi = ReturnType<typeof useRoom>;
