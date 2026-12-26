import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

// ?theme=livediagonal loads the Live Diagonal theme over the defaults, before
// the first render so screenshots never catch the unthemed look.
const theme =
  new URLSearchParams(window.location.search).get("theme") === "livediagonal"
    ? import("../../src/themes/livediagonal.css")
    : Promise.resolve();

void theme.then(() =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
