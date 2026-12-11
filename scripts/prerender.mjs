// Post-build prerender (#93).
//
// Default mode (CI-safe, zero dependencies): per-route static snapshots of
// dist/index.html with route-specific <title>/meta/canonical/robots injected
// (mirrors src/components/layout/RouteMeta.tsx — keep the two maps in sync)
// plus a <noscript> block so non-JS crawlers/shares see real copy, not an
// empty shell. The SPA boots normally on top (same bundle script tags).
//
// Full mode: PRERENDER_FULL=1 renders each route in headless Chrome via
// playwright-core (channel "chrome" or CHROME_PATH) and writes the executed
// HTML. Failures fall back to the meta snapshots — the build never breaks.
//
// Vercel serves dist/<route>/index.html for those paths before the SPA
// rewrite (filesystem wins), and client-side navigation is unaffected.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const BASE = 'https://www.xamsadine.ai';

const ROUTES = [
  { path: '/', title: 'XamSaDine — Islamic AI, Quran, Prayer Times & Duas', desc: "XamSaDine: ask the Council — trusted Islamic answers grounded in Qur'an and hadith, plus Quran reader, prayer times, zakat calculator and duas.", heading: 'Every question of faith, answered with wisdom.', index: true },
  { path: '/pricing', title: 'Pricing — XamSaDine', desc: 'XamSaDine plans: free Seeker, Student (500 Council questions/month) and custom Pro for mosques and schools.', heading: 'Pricing', index: true },
  { path: '/books', title: 'Digital Library — XamSaDine', desc: 'Browse and download authentic Islamic books across Qur’an, hadith, fiqh and aqeedah.', heading: 'Digital Library', index: true },
  { path: '/about', title: 'About — XamSaDine', desc: 'XamSaDine (know your deen, in Wolof) combines an AI Council grounded in authentic sources with Quran, prayer, classes and community tools.', heading: 'About XamSaDine', index: true },
  { path: '/faq', title: 'FAQ — XamSaDine', desc: 'How the Council answers, sources and methodology, quotas, languages and privacy — frequently asked questions.', heading: 'Frequently asked questions', index: true },
  { path: '/contact', title: 'Contact — XamSaDine', desc: 'Contact the XamSaDine team.', heading: 'Contact', index: true },
  { path: '/privacy', title: 'Privacy — XamSaDine', desc: 'How XamSaDine collects, uses and protects your personal data.', heading: 'Privacy', index: true },
  { path: '/terms', title: 'Terms — XamSaDine', desc: 'Terms of use for the XamSaDine platform.', heading: 'Terms of use', index: true },
  { path: '/data-compliance', title: 'Data compliance — XamSaDine', desc: 'Data compliance information for XamSaDine users.', heading: 'Data compliance', index: true },
];

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function snapshotFor(template, route) {
  const canonical = BASE + (route.path === '/' ? '/' : route.path);
  const robots = route.index ? 'index, follow, max-snippet:-1, max-image-preview:large' : 'noindex, nofollow';
  let html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(route.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${escapeHtml(route.desc)}"`)
    .replace(/<meta name="robots" content="[^"]*"/, `<meta name="robots" content="${robots}"`)
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${canonical}"`)
    .replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${escapeHtml(route.title)}"`)
    .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${escapeHtml(route.desc)}"`)
    .replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${canonical}"`)
    .replace(/<meta name="twitter:title" content="[^"]*"/, `<meta name="twitter:title" content="${escapeHtml(route.title)}"`)
    .replace(/<meta name="twitter:description" content="[^"]*"/, `<meta name="twitter:description" content="${escapeHtml(route.desc)}"`);
  const noscript = `<noscript><main><h1>${escapeHtml(route.heading)}</h1><p>${escapeHtml(route.desc)}</p><nav><a href="/">Home</a> · <a href="/pricing">Pricing</a> · <a href="/about">About</a> · <a href="/faq">FAQ</a> · <a href="/contact">Contact</a></nav></main></noscript>`;
  html = html.replace('</body>', `${noscript}</body>`);
  return html;
}

async function fullRender() {
  const { chromium } = await import('playwright-core');
  const http = await import('node:http');
  // Minimal static server for dist/ (playwright-core has no bundled server).
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = join(dist, urlPath);
    if (!existsSync(file) || !file.startsWith(dist)) file = join(dist, 'index.html');
    try {
      const body = readFileSync(file);
      const ext = file.slice(file.lastIndexOf('.'));
      res.writeHead(200, { 'Content-Type': types[ext] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404); res.end();
    }
  });
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const browser = await chromium.launch({
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
    executablePath: process.env.CHROME_PATH || undefined,
  });
  try {
    const page = await browser.newPage();
    for (const route of ROUTES) {
      await page.goto(`http://127.0.0.1:${port}${route.path}`, { waitUntil: 'networkidle', timeout: 20000 }).catch(() => {});
      const html = await page.content();
      const outPath = route.path === '/' ? join(dist, 'index.html') : join(dist, route.path, 'index.html');
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, html);
      console.log(`[prerender] full-render ${route.path}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

// Regenerate dist/sitemap.xml with live book URLs (#89) when a Convex
// deployment URL is available (Vercel env or local .env). Best-effort: on any
// failure the static public/sitemap.xml copied by vite build stays in place.
async function refreshSitemapWithBooks() {
  let convexUrl = process.env.VITE_CONVEX_URL;
  if (!convexUrl) {
    try {
      const envText = readFileSync(join(root, '.env'), 'utf8');
      const m = envText.match(/^VITE_CONVEX_URL=(.+)$/m);
      if (m) convexUrl = m[1].trim();
    } catch { /* no local env */ }
  }
  if (!convexUrl) {
    console.log('[prerender] no VITE_CONVEX_URL — keeping static sitemap only.');
    return;
  }
  try {
    const res = await fetch(`${convexUrl.replace(/\/$/, '')}/api/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'library:list', args: {} }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`convex query ${res.status}`);
    const data = await res.json();
    const books = Array.isArray(data?.value) ? data.value : [];
    if (books.length === 0) {
      console.log('[prerender] catalog empty — keeping static sitemap only.');
      return;
    }
    const sitemapPath = join(dist, 'sitemap.xml');
    let xml = readFileSync(sitemapPath, 'utf8');
    const today = new Date().toISOString().slice(0, 10);
    const entries = books
      .filter((b) => b && typeof b._id === 'string')
      .map((b) => `  <url><loc>https://www.xamsadine.ai/books/${b._id}</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`)
      .join('\n');
    xml = xml.replace('</urlset>', `${entries}\n</urlset>`);
    writeFileSync(sitemapPath, xml);
    console.log(`[prerender] sitemap: added ${books.length} book URLs.`);
  } catch (err) {
    console.warn(`[prerender] dynamic sitemap skipped (${err?.message ?? err}) — keeping static sitemap.`);
  }
}

async function main() {
  const templatePath = join(dist, 'index.html');
  if (!existsSync(templatePath)) {
    console.warn('[prerender] dist/index.html not found — run vite build first. Skipping.');
    return;
  }
  const template = readFileSync(templatePath, 'utf8');
  for (const route of ROUTES) {
    const outPath = route.path === '/' ? join(dist, 'index.html') : join(dist, route.path, 'index.html');
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, snapshotFor(template, route));
    console.log(`[prerender] snapshot ${route.path}`);
  }
  await refreshSitemapWithBooks();
  if (process.env.PRERENDER_FULL === '1') {
    try {
      await fullRender();
    } catch (err) {
      console.warn(`[prerender] full render unavailable (${err?.message ?? err}) — keeping meta snapshots.`);
    }
  }
}

main();
