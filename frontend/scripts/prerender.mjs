/**
 * prerender.mjs
 *
 * Post-build Node.js script (ESM) that:
 *   1. Reads dist/index.html as the HTML shell template.
 *   2. Imports dist/server/entry-server.js (the Vite SSR bundle).
 *   3. Renders each of the 4 public routes to a string.
 *   4. Injects per-route <title>, <meta>, <link rel="canonical">, and OG tags
 *      directly into <head> — replacing generic shell placeholders.
 *   5. Writes finalised HTML files:
 *        dist/index.html                       (home — overwritten)
 *        dist/features/index.html
 *        dist/ai-build-diagnostics/index.html
 *        dist/github-deployment/index.html
 *   6. Deletes dist/server/ (the SSR bundle — not needed at runtime).
 *
 * Run after:
 *   vite build                             (client bundle → dist/)
 *   vite build --ssr src/entry-server.jsx  (SSR bundle → dist/server/)
 */

import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(__dirname, "../dist");
const serverDir = resolve(distDir, "server");

// ─── Route metadata ─────────────────────────────────────────────────────────
const BASE_URL = "https://deployx-dun.vercel.app";

const ROUTES = [
  {
    path: "/",
    outFile: "index.html",          // written directly to dist/index.html
    title: "DeployX – GitHub Deployment Platform & AI Build Diagnostics",
    description:
      "Deploy GitHub projects with automated builds, deployment monitoring, live logs, rollback workflows, and AI-powered build diagnostics. Simplify your deployment workflow with DeployX.",
    canonical: `${BASE_URL}/`,
    ogTitle: "DeployX – GitHub Deployment Platform & AI Build Diagnostics",
    ogDescription:
      "Deploy GitHub projects with automated builds, deployment monitoring, live logs, rollback workflows, and AI-powered build diagnostics.",
    ogType: "website",
    twitterTitle: "DeployX – GitHub Deployment Platform & AI Build Diagnostics",
    twitterDescription:
      "Deploy GitHub projects with automated builds, live logs, rollback workflows, and AI diagnostics.",
  },
  {
    path: "/features",
    outFile: "features/index.html",
    title: "DeployX Features – GitHub CI/CD, AI Diagnostics & Edge Hosting",
    description:
      "Explore DeployX platform features: native GitHub continuous deployment, Google Gemini AI build diagnostics, real-time log streaming, custom domains, and 1-click rollbacks.",
    canonical: `${BASE_URL}/features`,
    ogTitle: "DeployX Features – GitHub CI/CD, AI Diagnostics & Edge Hosting",
    ogDescription:
      "Explore DeployX platform features: native GitHub continuous deployment, Google Gemini AI build diagnostics, real-time log streaming, custom domains, and 1-click rollbacks.",
    ogType: "website",
    twitterTitle: "DeployX Features – CI/CD, AI Diagnostics & Hosting",
    twitterDescription:
      "Explore DeployX platform features: GitHub CI/CD, Gemini AI build diagnostics, live logs, and rollbacks.",
  },
  {
    path: "/ai-build-diagnostics",
    outFile: "ai-build-diagnostics/index.html",
    title: "AI Build Diagnostics – Automated Deployment Error Remediation | DeployX",
    description:
      "Fix broken builds in seconds with DeployX AI Diagnostics. Powered by Google Gemini, DeployX analyzes deployment failure logs, identifies root causes, and suggests exact fixes.",
    canonical: `${BASE_URL}/ai-build-diagnostics`,
    ogTitle: "AI Build Diagnostics – Automated Deployment Error Remediation | DeployX",
    ogDescription:
      "Fix broken builds in seconds with DeployX AI Diagnostics. Powered by Google Gemini, DeployX analyzes deployment failure logs and suggests exact fixes.",
    ogType: "website",
    twitterTitle: "AI Build Diagnostics – Deployment Error Remediation | DeployX",
    twitterDescription:
      "Fix broken builds in seconds with DeployX AI Diagnostics powered by Google Gemini.",
  },
  {
    path: "/github-deployment",
    outFile: "github-deployment/index.html",
    title: "GitHub Deployment Platform – Automated CI/CD & Hosting | DeployX",
    description:
      "Connect your GitHub repository to DeployX for automated builds, instant push-to-deploy triggers, real-time log streaming, and zero-downtime production cutovers.",
    canonical: `${BASE_URL}/github-deployment`,
    ogTitle: "GitHub Deployment Platform – Automated CI/CD & Hosting | DeployX",
    ogDescription:
      "Connect your GitHub repository to DeployX for automated builds, push-to-deploy triggers, live logs, and zero-downtime production cutovers.",
    ogType: "website",
    twitterTitle: "GitHub Deployment Platform – Automated CI/CD | DeployX",
    twitterDescription:
      "Connect your GitHub repository to DeployX for automated builds, push triggers, and live logs.",
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Escape a string for safe injection into HTML attribute values.
 */
function escAttr(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Build the per-route <head> tag block to inject.
 * We replace the whole <head>...</head> in the shell to ensure no stale tags.
 */
function buildHead(route, shellHead) {
  const { title, description, canonical, ogTitle, ogDescription, ogType, twitterTitle, twitterDescription } = route;

  // Strip out any existing title / meta description / canonical / og / twitter
  // from the shell head so we don't duplicate them.
  let head = shellHead
    // Remove <title>...</title>
    .replace(/<title>[^<]*<\/title>/gi, "")
    // Remove <meta name="description" ...>
    .replace(/<meta\s[^>]*name=["']description["'][^>]*>/gi, "")
    // Remove <meta name="robots" ...>  — we'll re-add it
    .replace(/<meta\s[^>]*name=["']robots["'][^>]*>/gi, "")
    // Remove <link rel="canonical" ...>
    .replace(/<link\s[^>]*rel=["']canonical["'][^>]*>/gi, "")
    // Remove all og: meta tags
    .replace(/<meta\s[^>]*property=["']og:[^"']*["'][^>]*>/gi, "")
    // Remove all twitter: meta tags
    .replace(/<meta\s[^>]*name=["']twitter:[^"']*["'][^>]*>/gi, "");

  // Inject before </head>
  const injected = `
  <title>${escAttr(title)}</title>
  <meta name="description" content="${escAttr(description)}" />
  <meta name="robots" content="index,follow" />
  <link rel="canonical" href="${escAttr(canonical)}" />
  <meta property="og:type" content="${escAttr(ogType)}" />
  <meta property="og:title" content="${escAttr(ogTitle)}" />
  <meta property="og:description" content="${escAttr(ogDescription)}" />
  <meta property="og:url" content="${escAttr(canonical)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escAttr(twitterTitle)}" />
  <meta name="twitter:description" content="${escAttr(twitterDescription)}" />`;

  return head.replace("</head>", `${injected}\n</head>`);
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  // 1. Load the client-side HTML shell
  const shellPath = resolve(distDir, "index.html");
  const shell = readFileSync(shellPath, "utf-8");

  // Extract the <head>...</head> block from the shell
  const headMatch = shell.match(/<head>([\s\S]*?)<\/head>/i);
  if (!headMatch) {
    throw new Error("[prerender] Could not find <head> in dist/index.html");
  }
  const shellHead = headMatch[0]; // includes opening + closing <head> tags

  // Extract the <body>...</body> block from the shell (preserves script tags)
  const bodyMatch = shell.match(/<body>([\s\S]*?)<\/body>/i);
  if (!bodyMatch) {
    throw new Error("[prerender] Could not find <body> in dist/index.html");
  }
  const shellBody = bodyMatch[0];

  // 2. Import the SSR bundle
  const ssrBundlePath = pathToFileURL(resolve(serverDir, "entry-server.js")).href;
  console.log(`[prerender] Loading SSR bundle from: ${ssrBundlePath}`);
  const { render } = await import(ssrBundlePath);

  // 3. Render each route
  for (const route of ROUTES) {
    console.log(`[prerender] Rendering route: ${route.path}`);

    let appHtml;
    try {
      const result = render(route.path);
      appHtml = result.html;
    } catch (err) {
      console.error(`[prerender] Failed to render ${route.path}:`, err);
      process.exit(1);
    }

    // 4. Build the per-route <head>
    const finalHead = buildHead(route, shellHead);

    // 5. Replace <div id="root"></div> in the shell body with rendered HTML
    //    Use a regex that handles both empty and self-closing root divs.
    const finalBody = shellBody.replace(
      /<div\s+id=["']root["']\s*>(\s*)<\/div>/,
      `<div id="root">${appHtml}</div>`
    );

    // 6. Assemble the final HTML document
    const finalHtml = shell
      .replace(/<head>[\s\S]*?<\/head>/i, finalHead)
      .replace(/<body>[\s\S]*?<\/body>/i, finalBody);

    // 7. Write the output file
    const outPath = resolve(distDir, route.outFile);
    const outDir = dirname(outPath);
    if (!existsSync(outDir)) {
      mkdirSync(outDir, { recursive: true });
    }
    writeFileSync(outPath, finalHtml, "utf-8");
    console.log(`[prerender] ✓ Written: dist/${route.outFile}`);
  }

  // 8. Clean up the SSR bundle — not needed at Vercel runtime
  if (existsSync(serverDir)) {
    rmSync(serverDir, { recursive: true, force: true });
    console.log("[prerender] ✓ Cleaned up dist/server/");
  }

  console.log("\n[prerender] ✅ All routes pre-rendered successfully.\n");
}

main().catch((err) => {
  console.error("[prerender] Fatal error:", err);
  process.exit(1);
});
