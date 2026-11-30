import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

// Niente StrictMode: il doppio mount aprirebbe due volte i canali realtime e Street View.
createRoot(document.getElementById("root")!).render(<App />);
