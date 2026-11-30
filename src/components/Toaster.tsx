import { useEffect, useRef, useState } from "react";
import { setToastImpl } from "../lib/util";

export default function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  const t = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    setToastImpl((m, ms = 2600) => {
      setMsg(m);
      clearTimeout(t.current);
      t.current = setTimeout(() => setMsg(null), ms);
    });
  }, []);
  return msg ? <div className="toast">{msg}</div> : null;
}
