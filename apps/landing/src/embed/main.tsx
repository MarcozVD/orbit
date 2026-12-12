import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./embed.css";
import { AssistantDemo } from "./AssistantDemo.tsx";

// Theme follows the landing: `?tema=claro` gives the light app, the default is dark like the hero.
const light = new URLSearchParams(location.search).get("tema") === "claro";
document.documentElement.classList.toggle("dark", !light);

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <AssistantDemo />
    </StrictMode>,
  );
}
