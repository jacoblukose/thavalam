import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

if (import.meta.env.PROD) {
  // Recover once automatically if a deploy swapped hashed JS chunks under an open tab.
  window.addEventListener("vite:preloadError", (event) => {
    const key = "pg_chunk_reload_once";
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      event.preventDefault();
      window.location.reload();
    }
  });
  window.addEventListener("load", () => {
    sessionStorage.removeItem("pg_chunk_reload_once");
  });
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Service worker registration is progressive enhancement; ignore failures silently.
    });
  });
}
