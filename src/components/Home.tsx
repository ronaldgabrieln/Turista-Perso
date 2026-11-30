import { useState, type FormEvent } from "react";
import { storage } from "../lib/util";

interface Props {
  busy: boolean;
  onCreate: (name: string) => void;
  onJoin: (code: string, name: string) => void;
}

export function Compass({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M32 9 39 32 32 55 25 32Z" fill="currentColor" />
      <path d="M32 32 39 32 32 55Z" fill="#93c5fd" />
    </svg>
  );
}

/** Codice dal link del QR (?join=ABCDE); poi pulisce l'URL */
function takeJoinParam(): string {
  const params = new URLSearchParams(window.location.search);
  const c = (params.get("join") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
  if (params.has("join")) window.history.replaceState(null, "", window.location.pathname);
  return c;
}

export default function Home({ busy, onCreate, onJoin }: Props) {
  const [initialCode] = useState(takeJoinParam);
  const [modal, setModal] = useState<"create" | "join" | null>(initialCode ? "join" : null);
  const [name, setName] = useState(storage.get("tp_name") ?? "");
  const [code, setCode] = useState(initialCode);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (modal === "create") onCreate(n);
    else if (code.length >= 4) onJoin(code, n);
    setModal(null);
  };

  return (
    <main className="screen home">
      <section className="home-brand">
        <div className="brand-inner">
          <img
            className="academy-logo"
            src="/logo-accademia.png"
            alt="Academia de Lengua, Historia y Cultura Italiana"
            width={447}
            height={447}
          />
          <h1>
            Turista
            <br />
            <em>perso</em>
          </h1>
          <p className="subtitle">Gruppo di Studio della Accademia di Lingua, Storia e Cultura italiana</p>
        </div>
      </section>

      <section className="home-actions">
        <div className="actions-inner">
          <button className="btn primary big" disabled={busy} onClick={() => setModal("create")}>
            Crea una stanza
          </button>
          <button
            className="btn outline big"
            disabled={busy}
            onClick={() => {
              setCode("");
              setModal("join");
            }}
          >
            Unisciti a una stanza
          </button>
        </div>
      </section>

      {modal && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
          <form className="modal" onSubmit={submit}>
            <h2>{modal === "create" ? "Crea una stanza" : "Unisciti"}</h2>
            {modal === "join" && (
              <label>
                Codice stanza
                <input
                  className="code-input"
                  value={code}
                  maxLength={5}
                  autoFocus={code.length < 5}
                  required
                  autoComplete="off"
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                />
              </label>
            )}
            <label>
              Il tuo nome
              <input
                value={name}
                maxLength={20}
                required
                autoFocus={modal === "create" || code.length === 5}
                autoComplete="off"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setModal(null)}>
                Annulla
              </button>
              <button type="submit" className="btn primary">
                {modal === "create" ? "Crea" : "Entra"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
