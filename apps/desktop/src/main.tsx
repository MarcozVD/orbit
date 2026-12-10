import React from "react";
import ReactDOM from "react-dom/client";

import { insideTauri } from "./api/config.ts";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import App from "./App";
import "./index.css";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Orbit: #root container is missing from index.html");
}

ReactDOM.createRoot(container).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);

// The window starts hidden (no white frame while the page loads); show it once React has painted.
// The Rust side shows it anyway after 5 s if this never runs.
if (insideTauri()) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      void import("@tauri-apps/api/window").then(({ getCurrentWindow }) => getCurrentWindow().show());
    }),
  );
}
