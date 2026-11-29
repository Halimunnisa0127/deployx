import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "./styles/globals.css";
import Providers from "./app/providers";

const container = document.getElementById("root");

// If the container already contains server-rendered children (SSG prerender),
// use hydrateRoot to attach React without discarding the existing DOM.
// Otherwise fall back to createRoot for a clean client-side render.
if (container.hasChildNodes()) {
  hydrateRoot(
    container,
    <StrictMode>
      <Providers />
    </StrictMode>
  );
} else {
  createRoot(container).render(
    <StrictMode>
      <Providers />
    </StrictMode>
  );
}