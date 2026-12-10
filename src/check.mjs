#!/usr/bin/env node
// Verificări fără server și fără dependențe:
//   node site/src/check.mjs
// - JSON valid (texte, configurare, downloads.json);
// - aceleași chei (și aceleași lungimi de liste) în toate limbile, fără texte goale;
// - paginile generate sunt la zi cu sursele (build-ul refăcut în memorie dă aceleași fișiere);
// - HTML: etichete închise corect, id-uri unice, ținte pentru href="#…" / aria-controls / aria-labelledby,
//   alt pe imagini, lang pe <html>;
// - căile locale (href/src, url() din CSS) există și sunt relative (fără „/” la început);
// - downloads.json: fiecare variantă are text în toate limbile și adresă https.

import { readFileSync, readdirSync, statSync, existsSync, mkdtempSync, cpSync, rmSync } from "node:fs";
import { dirname, join, relative, resolve, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";

const SRC = dirname(fileURLToPath(import.meta.url));
const SITE = resolve(SRC, "..");
const errors = [];
const warn = [];
const fail = (m) => errors.push(m);

function readJson(p) {
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch (e) {
    fail(`${relative(SITE, p)}: JSON invalid (${e.message})`);
    return null;
  }
}

// ---------- JSON și chei ----------
const config = readJson(join(SRC, "site.config.json"));
const downloads = readJson(join(SITE, "downloads.json"));
const LANGS = config?.languages ?? [];
const T = Object.fromEntries(LANGS.map((l) => [l, readJson(join(SRC, "i18n", `${l}.json`))]));

function shape(v, path, out) {
  if (Array.isArray(v)) {
    out.set(path, `array:${v.length}`);
    v.forEach((x, i) => shape(x, `${path}[${i}]`, out));
  } else if (v && typeof v === "object") {
    out.set(path, "object");
    for (const k of Object.keys(v)) shape(v[k], path ? `${path}.${k}` : k, out);
  } else {
    out.set(path, typeof v);
    if (typeof v === "string" && v.trim() === "") out.set(path, "EMPTY");
  }
  return out;
}
const ref = LANGS[0];
const refShape = T[ref] ? shape(T[ref], "", new Map()) : new Map();
for (const l of LANGS) {
  if (!T[l]) continue;
  const s = shape(T[l], "", new Map());
  for (const [k, v] of refShape) if (!s.has(k)) fail(`i18n/${l}.json: lipsește cheia ${k}`);
  for (const [k, v] of s) {
    if (!refShape.has(k)) fail(`i18n/${l}.json: cheie în plus ${k} (nu există în ${ref})`);
    else if (refShape.get(k) !== v) fail(`i18n/${l}.json: ${k} este ${v}, în ${ref} este ${refShape.get(k)}`);
    if (v === "EMPTY") fail(`i18n/${l}.json: text gol la ${k}`);
  }
  // aceleași {variabile} ca în limba de referință
  for (const [k] of refShape) {
    const get = (o) => k.split(/\.|\[|\]/).filter(Boolean).reduce((a, p) => (a == null ? a : a[p]), o);
    const a = get(T[ref]), b = get(T[l]);
    if (typeof a === "string" && typeof b === "string") {
      const va = (a.match(/\{\w+\}/g) || []).sort().join(), vb = (b.match(/\{\w+\}/g) || []).sort().join();
      if (va !== vb) fail(`i18n/${l}.json: ${k} are variabilele [${vb}], în ${ref} [${va}]`);
    }
  }
}
console.log(`texte: ${refShape.size} chei × ${LANGS.length} limbi`);

// ---------- downloads.json ----------
if (downloads) {
  if (typeof downloads.version !== "string" || !/^\d+\.\d+\.\d+/.test(downloads.version)) fail("downloads.json: version lipsă sau invalidă");
  const ids = new Set();
  for (const it of downloads.items ?? []) {
    if (ids.has(it.id)) fail(`downloads.json: id dublat ${it.id}`);
    ids.add(it.id);
    if (!["mac", "win", "linux"].includes(it.os)) fail(`downloads.json: ${it.id}: os necunoscut ${it.os}`);
    if (typeof it.published !== "boolean") fail(`downloads.json: ${it.id}: published trebuie să fie true/false`);
    if (!/^https:\/\//.test(it.url ?? "")) fail(`downloads.json: ${it.id}: url trebuie să înceapă cu https://`);
    for (const l of LANGS) if (!T[l]?.download?.variants?.[it.id]) fail(`i18n/${l}.json: lipsește download.variants.${it.id}`);
  }
}

// ---------- Paginile generate sunt la zi ----------
{
  const tmp = mkdtempSync(join(tmpdir(), "aloboss-site-"));
  try {
    cpSync(SITE, tmp, { recursive: true, filter: (p) => !p.includes(".git") });
    execFileSync(process.execPath, [join(tmp, "src", "build.mjs")], { stdio: "ignore" });
    for (const f of ["index.html", "404.html", "robots.txt", ...LANGS.map((l) => `${l}/index.html`)]) {
      const a = readFileSync(join(SITE, f), "utf8"), b = readFileSync(join(tmp, f), "utf8");
      if (a !== b) fail(`${f} nu e la zi cu sursele: rulează node site/src/build.mjs`);
    }
    // sitemap.xml conține data generării; se compară fără <lastmod>
    const strip = (s) => s.replace(/<lastmod>[^<]*<\/lastmod>/g, "");
    if (strip(readFileSync(join(SITE, "sitemap.xml"), "utf8")) !== strip(readFileSync(join(tmp, "sitemap.xml"), "utf8"))) fail("sitemap.xml nu e la zi");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

// ---------- HTML ----------
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr", "path", "circle", "rect", "stop"]);
const RAW = new Set(["script", "style"]);

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (n === "node_modules" || n === ".git") continue;
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
const files = walk(SITE);
const htmlFiles = files.filter((f) => f.endsWith(".html") && !relative(SITE, f).startsWith("src"));

function checkHtml(file) {
  const rel = relative(SITE, file);
  const html = readFileSync(file, "utf8");
  if (!/^<!doctype html>/i.test(html)) fail(`${rel}: lipsește <!doctype html>`);
  if (!/<html lang="[a-z]{2}"/.test(html)) fail(`${rel}: <html> fără lang`);
  const stack = [];
  const ids = new Map();
  const refs = [];
  const links = [];
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith("<!--")) continue;
    const [, close, rawName, attrs, selfClose] = m;
    const name = rawName.toLowerCase();
    const line = html.slice(0, m.index).split("\n").length;
    if (close) {
      const top = stack.pop();
      if (top !== name) {
        fail(`${rel}:${line}: </${name}> închide <${top}>`);
        return;
      }
      continue;
    }
    const a = {};
    for (const am of attrs.matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) a[am[1].toLowerCase()] = am[2] ?? am[3] ?? am[4] ?? "";
    if (a.id) {
      if (ids.has(a.id)) fail(`${rel}:${line}: id dublat „${a.id}”`);
      ids.set(a.id, line);
    }
    if (name === "img" && !("alt" in a)) fail(`${rel}:${line}: <img> fără alt`);
    for (const k of ["aria-controls", "aria-labelledby", "aria-describedby"]) if (a[k]) for (const id of a[k].split(/\s+/)) refs.push([id, line, k]);
    if (a.href !== undefined) links.push([a.href, line, name]);
    if (a.src !== undefined) links.push([a.src, line, name]);
    if (RAW.has(name)) {
      const end = html.indexOf(`</${name}>`, re.lastIndex);
      if (end < 0) fail(`${rel}:${line}: <${name}> neînchis`);
      re.lastIndex = end + name.length + 3;
      if (name === "script" && /application\/(ld\+)?json/.test(a.type || "")) {
        try {
          JSON.parse(html.slice(m.index + m[0].length, end));
        } catch (e) {
          fail(`${rel}:${line}: JSON invalid în <script>: ${e.message}`);
        }
      }
      continue;
    }
    if (!VOID.has(name) && !selfClose) stack.push(name);
  }
  if (stack.length) fail(`${rel}: etichete neînchise: ${stack.join(", ")}`);
  for (const [id, line, k] of refs) if (!ids.has(id)) fail(`${rel}:${line}: ${k}="${id}" fără element`);
  // texte rămase neînlocuite
  // (șabloanele din atributele data-* le completează site.js, deci sunt lăsate deoparte)
  const visible = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/\sdata-[\w-]+="[^"]*"/g, "");
  for (const mm of visible.matchAll(/\{\{|\{[a-z]+\}/g)) fail(`${rel}: variabilă neînlocuită „${mm[0]}”`);
  for (const [href, line] of links) checkLink(rel, file, href, line, ids);
}

const external = new Set();
function checkLink(rel, file, href, line, ids) {
  if (/^(https?:|mailto:|data:)/.test(href)) {
    if (/^http:/.test(href)) fail(`${rel}:${line}: link http (nu https): ${href}`);
    external.add(href.split("#")[0]);
    return;
  }
  if (href.startsWith("#")) {
    if (href.length > 1 && !ids.has(href.slice(1))) fail(`${rel}:${line}: ancoră fără țintă ${href}`);
    return;
  }
  if (href.startsWith("/")) {
    fail(`${rel}:${line}: cale absolută „${href}” (site-ul e servit dintr-un subdosar: folosește căi relative)`);
    return;
  }
  const path = href.split(/[?#]/)[0];
  const target = resolve(dirname(file), path);
  if (!target.startsWith(SITE)) fail(`${rel}:${line}: calea iese din site: ${href}`);
  const t = path === "" || path.endsWith("/") ? join(target, "index.html") : target;
  if (!existsSync(t)) fail(`${rel}:${line}: lipsește ${href} (${relative(SITE, t)})`);
}

for (const f of htmlFiles) checkHtml(f);
console.log(`HTML: ${htmlFiles.length} fișiere`);

// ---------- CSS: url() relative și existente ----------
for (const f of files.filter((f) => f.endsWith(".css"))) {
  const css = readFileSync(f, "utf8");
  for (const mm of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    const u = mm[1];
    if (u.startsWith("data:")) continue;
    if (u.startsWith("/") || /^https?:/.test(u)) fail(`${relative(SITE, f)}: url() trebuie să fie relativ: ${u}`);
    else if (!existsSync(resolve(dirname(f), u))) fail(`${relative(SITE, f)}: lipsește ${u}`);
  }
}

// ---------- sitemap, robots, fișiere obligatorii ----------
for (const f of [".nojekyll", "robots.txt", "sitemap.xml", "404.html", "downloads.json", "assets/img/og.jpg", "assets/fonts/LICENSE-Inter.txt", "assets/fonts/LICENSE-JetBrainsMono.txt"])
  if (!existsSync(join(SITE, f))) fail(`lipsește ${f}`);
const sm = readFileSync(join(SITE, "sitemap.xml"), "utf8");
for (const l of LANGS) if (!sm.includes(`<loc>${config.baseUrl}${l}/</loc>`)) fail(`sitemap.xml: lipsește ${config.baseUrl}${l}/`);
if (!readFileSync(join(SITE, "robots.txt"), "utf8").includes(`${config.baseUrl}sitemap.xml`)) fail("robots.txt: Sitemap greșit");

// ---------- conținut: fără link spre depozitul de cod, prețuri sau licență ----------
const allText = LANGS.map((l) => JSON.stringify(T[l])).join("\n");
for (const [re, what] of [
  [/github\.com\/AloBoss-AI\/desktop/i, "link către depozitul de cod"],
  [/licen[cțtsz]|license|licenza|licencia|open[- ]source|cod(ul)? sursă|source code|codice sorgente|código fuente/i, "afirmație despre licență / cod sursă"],
  [/pre[țt]|pricing|prezz|precio|€|\blei\b/i, "preț"],
]) {
  const mm = allText.match(re);
  if (mm) fail(`texte: ${what} („${mm[0]}”)`);
}

console.log(`linkuri externe: ${[...external].sort().join(", ")}`);
if (warn.length) console.log("Avertismente:\n  " + warn.join("\n  "));
if (errors.length) {
  console.error(`\n${errors.length} probleme:\n  ` + errors.join("\n  "));
  process.exit(1);
}
console.log("OK");
