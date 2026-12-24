import { createRoot } from "react-dom/client";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import App from "./App";
import "./index.css";

// label widths are measured, so the first draw waits for the font
Promise.all(["400 12px", "600 12px"].map((f) => document.fonts.load(`${f} "IBM Plex Sans"`)))
  .catch(() => {})
  .then(() => createRoot(document.getElementById("root")!).render(<App />));
