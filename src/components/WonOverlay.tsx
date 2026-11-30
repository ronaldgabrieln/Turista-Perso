import { monumentOf } from "../lib/monuments";
import type { RoomApi } from "../lib/useRoom";
import { MY_ID, fmtTime } from "../lib/util";

export default function WonOverlay({ api }: { api: RoomApi }) {
  const room = api.room!;
  const m = monumentOf(room);
  const host = room.host_id === MY_ID;
  const tourist = api.players.find((p) => p.id === room.tourist_id);
  const who = room.tourist_id === MY_ID ? "Sei arrivato" : `${tourist?.name ?? "Il turista"} è arrivato`;
  const t =
    room.won_at && room.started_at ? fmtTime(new Date(room.won_at).getTime() - new Date(room.started_at).getTime()) : "";

  return (
    <div className="overlay">
      <div className="card narrow center-text won">
        <div className="big-emoji">🎉</div>
        <h2>Arrivato!</h2>
        <p>
          {who} a <strong>{m.name}</strong> ({m.city}){t && <> in {t}</>}. Bravissimi!
        </p>
        {host ? (
          <button className="btn primary big" onClick={() => api.updateRoom({ status: "lobby" })}>
            Nuova partita
          </button>
        ) : (
          <p className="muted">Il creatore può avviare una nuova partita.</p>
        )}
      </div>
    </div>
  );
}
