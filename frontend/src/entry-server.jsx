/**
 * entry-server.jsx
 *
 * Vite SSR entry used exclusively by the prerender script.
 * Renders a given URL path to a static HTML string.
 *
 * Key design decisions:
 *  - Uses StaticRouter (from "react-router") for server-side routing (RR v7).
 *  - Wraps in a minimal SSR-safe Provider that skips auth initialisation
 *    (getCurrentUser dispatches a network call we don't want during build).
 *  - ThemeProvider is replaced with a plain wrapper; it reads window which
 *    is undefined in Node. The class "dark" is baked into the HTML shell.
 */

import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import rootReducer from "./store/rootReducer";

// Page components (public routes only)
import Home from "./pages/Home";
import Features from "./pages/Features";
import AiDiagnostics from "./pages/AiDiagnostics";
import GithubDeployment from "./pages/GithubDeployment";

/** Map of route path -> React element to render */
const ROUTE_ELEMENTS = {
  "/": <Home />,
  "/features": <Features />,
  "/ai-build-diagnostics": <AiDiagnostics />,
  "/github-deployment": <GithubDeployment />,
};

/**
 * Render a public route URL to an HTML string.
 * Returns the rendered HTML string or throws if the route is unknown.
 *
 * @param {string} url - The pathname to render, e.g. "/features"
 * @returns {{ html: string }}
 */
export function render(url) {
  // Fresh isolated store per render — no shared state between routes.
  const store = configureStore({ reducer: rootReducer });

  const element = ROUTE_ELEMENTS[url];
  if (!element) {
    throw new Error(`[entry-server] Unknown route for prerender: ${url}`);
  }

  const html = renderToString(
    <Provider store={store}>
      {/*
        ThemeProvider reads window.matchMedia — not available in Node.
        We skip it here; the HTML shell already has class="dark" on <html>.
        The browser-side ThemeProvider takes over on hydration.
      */}
      <StaticRouter location={url}>
        {element}
      </StaticRouter>
    </Provider>
  );

  return { html };
}
