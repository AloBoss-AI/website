#!/usr/bin/env node
// Generează paginile statice ale site-ului din `src/i18n/*.json`, `src/site.config.json` și
// `downloads.json`. Rulează-l după ce schimbi un text, adresa de bază sau capturile:
//
//   node site/src/build.mjs
//
// Rezultatul (index.html, ro/, en/, it/, es/, 404.html, sitemap.xml, robots.txt) se publică așa
// cum e: site-ul nu are nevoie de build pe server. Fără dependențe, doar Node 18+.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = dirname(fileURLToPath(import.meta.url));
const SITE = join(SRC, "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));

const config = readJson(join(SRC, "site.config.json"));
const downloads = readJson(join(SITE, "downloads.json"));
const LANGS = config.languages;
const BASE = config.baseUrl.endsWith("/") ? config.baseUrl : config.baseUrl + "/";
const T = Object.fromEntries(LANGS.map((l) => [l, readJson(join(SRC, "i18n", `${l}.json`))]));

// ---------------------------------------------------------------------------
// Utilitare
// ---------------------------------------------------------------------------

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

// Iconițele aplicației (src/components/ui/Icon.tsx), stroke 24×24.
const ICONS = {
  dash: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",
  bot: "M7 8h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3zM12 8V4M9 14h.01M15 14h.01",
  list: "M3 6h18M3 12h18M3 18h12",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z",
  chip: "M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3",
  cloud: "M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z",
  gear: "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1",
  mic: "M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3zM5 10a7 7 0 0 0 14 0M12 17v4",
  brain: "M9 3h6M12 3v3M7 6h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zM9 12h.01M15 12h.01M10 16h4",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
  monitor: "M4 5h16v11H4zM8 20h8M12 16v4",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5",
  plus: "M12 5v14M5 12h14",
  download: "M12 3v12M7 10l5 5 5-5M5 21h14",
  bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
  chevronDown: "m7 10 5 5 5-5",
  send: "M5 12h14M13 6l6 6-6 6",
  check: "M5 12.5l4.5 4.5L19 7",
  speaker: "M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6",
  headphones: "M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zM20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  webhook: "M9 16a3 3 0 1 1-5.2 2M12 8a3 3 0 1 1 5 2.3l-3 5.2M15 18a3 3 0 1 1 1.8 2.7H8",
  forward: "M4 18v-3a6 6 0 0 1 6-6h10M15 4l5 5-5 5",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3",
  key: "M15 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM10.8 13.2 3 21M6 18l2 2M8.5 15.5l2 2",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01",
  wave: "M3 10v4M7 7v10M11 4v16M15 8v8M19 11v2",
};
// Iconițele grupurilor de funcții (cheia `icon` din i18n).
const FEATURE_ICON = { phone: "phone", chip: "chip", tool: "webhook", globe: "globe", memory: "users", list: "list", spark: "forward", bell: "bell", export: "download" };

const icon = (name, cls = "ic") =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICONS[name]}"/></svg>`;

// Dimensiunile unei imagini PNG (pentru capturile reale), ca pagina să nu sară la încărcare.
function pngSize(file) {
  try {
    const b = readFileSync(file);
    if (b.toString("ascii", 1, 4) !== "PNG") return null;
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Ilustrațiile interfeței (înlocuibile cu capturi reale din site.config.json → screenshots)
// ---------------------------------------------------------------------------

// Modelele pe etape ale agenților fictivi (aceleași în toate limbile; numele vin din catalogul aplicației).
const STACKS = [
  [["STT", "Whisper large-v3 turbo", "local"], ["LLM", "Anthropic", "cloud"], ["TTS", "Supertonic 3", "local"]],
  [["STT", "Whisper large-v3 turbo", "local"], ["LLM", "Qwen 3.5 4B", "local"], ["TTS", "Piper", "local"]],
  [["STT", "Deepgram nova-3", "cloud"], ["LLM", "OpenAI", "cloud"], ["TTS", "ElevenLabs", "cloud"]],
  [["STT", "Groq · Whisper", "cloud"], ["LLM", "Google Gemini", "cloud"], ["TTS", "Piper", "local"]],
];
const MODE_TONE = { hybrid: "accent", local: "success", cloud: "neutral" };
const OUTCOME_TONE = { achieved: "success", partial: "violet", not_achieved: "danger" };

function appSidebar(t, active) {
  const n = t.mock.nav;
  const item = (key, ic, count) =>
    `<span class="m-nav__item${key === active ? " is-active" : ""}">${icon(ic)}<span class="m-nav__label">${esc(n[key])}</span>${count ? `<span class="m-nav__count">${count}</span>` : ""}</span>`;
  return `<span class="m-side">
  <span class="m-brand"><img src="{{ROOT}}assets/img/icon.svg" alt="" width="28" height="28"><span>AloBoss</span></span>
  ${item("dashboard", "dash", "1")}
  ${item("agents", "bot")}
  ${item("calls", "list", "61")}
  ${item("numbers", "phone")}
  ${item("knowledge", "book")}
  <span class="m-nav__section">${esc(n.engines)}</span>
  ${item("localModels", "chip")}
  ${item("providers", "cloud")}
  <span class="m-nav__section">${esc(n.system)}</span>
  ${item("settings", "gear")}
</span>`;
}

const badge = (tone, text, small) => `<span class="m-badge m-badge--${tone}${small ? " m-badge--sm" : ""}">${esc(text)}</span>`;
const initials = (a, size = "") => `<span class="m-initials${size}" style="--c:${a.color}">${esc(a.initials)}</span>`;

function mockDashboard(t) {
  const d = t.mock.dashboard;
  const agents = t.mock.agents.list.filter((a) => a.status === "active").slice(0, 3);
  return `<span class="m-app">${appSidebar(t, "dashboard")}
<span class="m-main">
  <span class="m-head"><span><span class="m-h1">${esc(t.mock.nav.dashboard)}</span><span class="m-sub">${esc(d.subtitle)}</span></span>
    <span class="m-head__actions"><span class="m-toggle"><span class="m-check">${icon("check")}</span>${esc(d.takeCalls)}</span><span class="m-btn m-btn--icon">${icon("bell")}</span></span></span>
  <span class="m-hero">
    <span class="m-hero__icon">${icon("phone")}</span>
    <span class="m-hero__main">
      <span class="m-hero__meta"><span class="m-live">${esc(d.inCall)}</span> · ${esc(d.agentLine)}</span>
      <span class="m-hero__number">${esc(d.number)}</span>
      <span class="m-hero__again">${esc(d.again)}</span>
      <span class="m-hero__text"><b>${esc(d.client)}</b> ${esc(d.quote)}</span>
    </span>
    <span class="m-viz" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
    <span class="m-hero__actions"><span class="m-btn">${icon("headphones")}${esc(d.listen)}</span><span class="m-btn m-btn--danger">${esc(d.hangup)}</span></span>
  </span>
  <span class="m-cols">
    <span class="m-card m-agents">
      <span class="m-card__head"><span class="m-h2">${esc(d.activeAgents)}</span><span class="m-link">${icon("plus")}${esc(d.newAgent)}</span></span>
      ${agents
        .map((a) => {
          const i = t.mock.agents.list.indexOf(a);
          return `<span class="m-agent">${initials(a)}<span class="m-agent__text"><span class="m-agent__name">${esc(a.name)}</span><span class="m-agent__stack">${STACKS[i].map((s) => esc(s[1])).join(" · ")}</span></span>${badge(MODE_TONE[a.mode], t.mock.modes[a.mode])}<span class="m-agent__calls">${esc(fill(d.callsToday, { n: a.calls }))}</span></span>`;
        })
        .join("\n      ")}
    </span>
    <span class="m-card m-today">
      <span class="m-h2">${esc(d.today)}</span>
      <span class="m-stats">
        <span class="m-stat"><span class="m-stat__v">61</span><span class="m-stat__l">${esc(d.calls)}</span></span>
        <span class="m-stat"><span class="m-stat__v">84%</span><span class="m-stat__l">${esc(d.resolved)}</span></span>
        <span class="m-stat"><span class="m-stat__v">${esc(d.costValue)}</span><span class="m-stat__l">${esc(d.cost)}</span></span>
      </span>
      <span class="m-timeline">
        ${d.timeline
          .map(
            (e) =>
              `<span class="m-tl"><span class="m-tl__time">${esc(e.time)}</span><span class="m-tl__dot m-tl__dot--${OUTCOME_TONE[e.outcome]}"></span><span class="m-tl__text"><span class="m-tl__title">${esc(e.text)}</span><span class="m-tl__sub">${esc(e.sub)}</span></span></span>`,
          )
          .join("\n        ")}
      </span>
    </span>
  </span>
</span></span>`;
}

function mockAgents(t) {
  const a = t.mock.agents;
  const modes = ["all", "hybrid", "local", "cloud"];
  const counts = { all: a.list.length, hybrid: a.list.filter((x) => x.mode === "hybrid").length, local: a.list.filter((x) => x.mode === "local").length, cloud: a.list.filter((x) => x.mode === "cloud").length };
  return `<span class="m-app">${appSidebar(t, "agents")}
<span class="m-main">
  <span class="m-head"><span><span class="m-h1">${esc(a.title)}</span><span class="m-sub">${esc(a.subtitle)}</span></span>
    <span class="m-head__actions"><span class="m-btn m-btn--primary">${icon("plus")}${esc(t.mock.dashboard.newAgent)}<span class="m-btn__split">${icon("chevronDown")}</span></span></span></span>
  <span class="m-filters">
    <span class="m-chips">${modes.map((m, i) => `<span class="m-chip${i === 0 ? " is-active" : ""}">${esc(m === "all" ? a.all : t.mock.modes[m])} <b>${counts[m]}</b></span>`).join("")}</span>
    <span class="m-search">${icon("search")}${esc(a.search)}</span>
  </span>
  <span class="m-grid">
    ${a.list
      .map(
        (x, i) => `<span class="m-acard">
      <span class="m-acard__head">${initials(x, " m-initials--lg")}<span class="m-acard__title"><span class="m-acard__name">${esc(x.name)}</span><span class="m-acard__status${x.status === "active" ? " is-active" : ""}">${esc(x.status === "active" ? a.active : a.paused)}</span></span>${badge(MODE_TONE[x.mode], t.mock.modes[x.mode])}</span>
      <span class="m-acard__desc">${esc(x.desc)}</span>
      <span class="m-acard__stack">${STACKS[i].map((s) => `<span class="m-stage"><span class="m-stage__step">${s[0]}</span><span class="m-stage__model">${esc(s[1])}</span>${badge(s[2] === "local" ? "success" : "info", s[2] === "local" ? t.how.localLabel : t.how.cloudLabel, true)}</span>`).join("")}</span>
      <span class="m-acard__foot"><span class="m-mono">${esc(x.number)}</span><span><b>${x.calls}</b> ${esc(a.callsToday)}</span></span>
      <span class="m-acard__actions"><span class="m-btn">${esc(a.edit)}</span><span class="m-btn m-btn--soft">${icon("mic")}${esc(a.test)}</span></span>
    </span>`,
      )
      .join("\n    ")}
  </span>
</span></span>`;
}

function mockCalls(t) {
  const c = t.mock.calls;
  const cols = c.cols;
  return `<span class="m-app">${appSidebar(t, "calls")}
<span class="m-main">
  <span class="m-head"><span><span class="m-h1">${esc(c.title)}</span><span class="m-sub">${esc(c.subtitle)}</span></span>
    <span class="m-head__actions"><span class="m-btn">${icon("download")}${esc(c.export)}</span></span></span>
  <span class="m-filters">
    <span class="m-search m-search--wide">${icon("search")}${esc(c.search)}</span>
    <span class="m-seg"><span>${esc(c.viewPeople)}</span><span class="is-active">${esc(c.viewCalls)}</span></span>
  </span>
  <span class="m-table">
    <span class="m-tr m-tr--head"><span>${esc(cols.number)}</span><span>${esc(cols.agent)}</span><span>${esc(cols.engine)}</span><span>${esc(cols.result)}</span><span>${esc(cols.duration)}</span><span>${esc(cols.cost)}</span><span>${esc(cols.date)}</span></span>
    ${c.rows
      .map(
        (r) =>
          `<span class="m-tr"><span class="m-mono m-strong">${esc(r.number)}</span><span>${esc(r.agent)}</span><span>${badge(MODE_TONE[r.mode], t.mock.modes[r.mode], true)}</span><span class="m-result">${badge(OUTCOME_TONE[r.outcome], t.mock.outcomes[r.outcome])}<span class="m-result__reason">${esc(r.reason)}</span></span><span class="m-num">${esc(r.duration)}</span><span class="m-num">${esc(r.cost)}</span><span class="m-muted">${esc(r.date)}</span></span>`,
      )
      .join("\n    ")}
  </span>
</span></span>`;
}

const MOCKS = { dashboard: mockDashboard, agents: mockAgents, calls: mockCalls };

/** O ilustrație de ecran sau, dacă e configurată, captura reală. Locul unic: site.config.json → screenshots. */
function screen(t, lang, name) {
  const alt = t.screens[name].alt;
  const shot = config.screenshots?.[name];
  if (shot) {
    const rel = fill(shot, { lang });
    const size = rel.endsWith(".png") ? pngSize(join(SITE, rel)) : null;
    const dims = size ? ` width="${size.w}" height="${size.h}"` : "";
    return `<img class="shot__img" src="{{ROOT}}${esc(rel)}" alt="${esc(alt)}"${dims} loading="lazy" decoding="async">`;
  }
  return `<div class="shot__mock" role="img" aria-label="${esc(alt)}">${MOCKS[name](t)}</div>`;
}

// ---------------------------------------------------------------------------
// Secțiunile paginii
// ---------------------------------------------------------------------------

function header(t, lang) {
  const n = t.nav;
  const langs = LANGS.map(
    (l) =>
      `<li><a href="{{ROOT}}${l}/" hreflang="${l}" lang="${l}" data-lang="${l}"${l === lang ? ' aria-current="page"' : ""} title="${esc(T[l].meta.langName)}" aria-label="${esc(T[l].meta.langName)}">${l.toUpperCase()}</a></li>`,
  ).join("");
  return `<a class="skip" href="#main">${esc(n.skip)}</a>
<header class="top">
  <div class="wrap top__inner">
    <a class="brand" href="#top" aria-label="${esc(n.home)}"><img src="{{ROOT}}assets/img/icon.svg" alt="" width="30" height="30"><span>AloBoss</span></a>
    <nav class="top__nav" aria-label="${esc(n.label)}">
      <ul>
        <li><a href="#how">${esc(n.how)}</a></li>
        <li><a href="#features">${esc(n.features)}</a></li>
        <li><a href="#screens">${esc(n.screens)}</a></li>
        <li><a href="#privacy">${esc(n.privacy)}</a></li>
      </ul>
    </nav>
    <nav class="langs" aria-label="${esc(n.language)}"><ul>${langs}</ul></nav>
    <a class="btn btn--primary btn--sm top__cta" href="#download">${icon("download")}<span>${esc(n.download)}</span></a>
  </div>
</header>`;
}

function hero(t) {
  const h = t.hero;
  const d = h.demo;
  return `<section class="hero" id="top" aria-labelledby="hero-title">
  <div class="wrap hero__grid">
    <div class="hero__copy">
      <p class="eyebrow">${esc(h.eyebrow)}</p>
      <h1 id="hero-title">${h.title}</h1>
      <p class="hero__lead">${esc(h.lead)}</p>
      <div class="hero__cta">
        <a class="btn btn--primary btn--lg" href="#download" data-cta-download data-label-generic="${esc(h.ctaGeneric)}" data-label-for="${esc(h.ctaFor)}">${icon("download")}<span>${esc(h.ctaGeneric)}</span></a>
        <a class="btn btn--ghost btn--lg" href="#how">${esc(h.ctaHow)}</a>
      </div>
      <ul class="hero__points">${h.points.map((p) => `<li>${icon("check")}${esc(p)}</li>`).join("")}</ul>
    </div>
    <div class="hero__visual">
      <div class="call" role="img" aria-label="${esc(h.shotAlt)}">
        <div class="call__top">
          <span class="call__ring">${icon("phone")}</span>
          <span class="call__meta"><span class="call__live">${esc(d.inCall)}</span><span class="call__line">${esc(d.line)}</span><span class="call__number">${esc(d.number)}</span></span>
          <span class="call__viz" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
        </div>
        <div class="call__body">
          <p class="bubble bubble--caller"><b>${esc(d.client)}</b>${esc(d.caller)}</p>
          <p class="toolchip">${icon("webhook")}<span>${esc(d.tool)}</span>${icon("check", "ic ic--ok")}</p>
          <p class="bubble bubble--agent"><b>${esc(d.robot)}</b>${esc(d.agent)}</p>
        </div>
        <div class="call__stages">
          ${t.how.stages
            .map(
              (s, i) =>
                `<span class="stagepill">${icon(["mic", "brain", "speaker"][i])}<span>${esc(s.verb)}</span><span class="tag tag--${i === 1 ? "cloud" : "local"}">${esc(i === 1 ? t.how.cloudLabel : t.how.localLabel)}</span></span>`,
            )
            .join("")}
        </div>
      </div>
    </div>
  </div>
</section>`;
}

function how(t) {
  const h = t.how;
  const stageIcons = ["mic", "brain", "speaker"];
  const node = (cls, ic, title, text) => `<li class="flow__node ${cls}"><span class="flow__icon">${icon(ic)}</span><span class="flow__name">${esc(title)}</span><span class="flow__text">${esc(text)}</span></li>`;
  return `<section class="section" id="how" aria-labelledby="how-title">
  <div class="wrap">
    <div class="section__head">
      <p class="kicker">${esc(h.kicker)}</p>
      <h2 id="how-title">${esc(h.title)}</h2>
      <p class="section__lead">${esc(h.lead)}</p>
    </div>
    <ol class="flow" aria-label="${esc(h.diagramLabel)}">
      ${node("flow__node--end", "phone", h.call.name, h.call.text)}
      ${h.stages
        .map(
          (s, i) => `<li class="flow__node flow__node--stage">
        <span class="flow__step">${i + 1}</span>
        <span class="flow__icon">${icon(stageIcons[i])}</span>
        <span class="flow__verb">${esc(s.verb)}</span>
        <span class="flow__name">${esc(s.name)}</span>
        <span class="flow__text">${esc(s.text)}</span>
        <span class="flow__opts">
          <span class="opt"><span class="tag tag--local">${esc(h.localLabel)}</span><span>${esc(s.local)}</span></span>
          <span class="opt"><span class="tag tag--cloud">${esc(h.cloudLabel)}</span><span>${esc(s.cloud)}</span></span>
        </span>
      </li>`,
        )
        .join("\n      ")}
      ${node("flow__node--end", "headphones", h.back.name, h.back.text)}
    </ol>
    <p class="note">${icon("mic")}<span>${esc(h.note)}</span></p>
  </div>
</section>`;
}

function features(t) {
  const f = t.features;
  return `<section class="section section--alt" id="features" aria-labelledby="features-title">
  <div class="wrap">
    <div class="section__head">
      <p class="kicker">${esc(f.kicker)}</p>
      <h2 id="features-title">${esc(f.title)}</h2>
      <p class="section__lead">${esc(f.lead)}</p>
    </div>
    <ul class="features">
      ${f.groups
        .map(
          (g) => `<li class="feature">
        <span class="feature__icon">${icon(FEATURE_ICON[g.icon])}</span>
        <h3>${esc(g.title)}</h3>
        <p class="feature__text">${esc(g.text)}</p>
        <ul class="feature__list">${g.items.map((it) => `<li>${esc(it)}</li>`).join("")}</ul>
      </li>`,
        )
        .join("\n      ")}
    </ul>
  </div>
</section>`;
}

function screens(t, lang) {
  const s = t.screens;
  const names = ["dashboard", "agents", "calls"];
  return `<section class="section" id="screens" aria-labelledby="screens-title">
  <div class="wrap">
    <div class="section__head">
      <p class="kicker">${esc(s.kicker)}</p>
      <h2 id="screens-title">${esc(s.title)}</h2>
      <p class="section__lead">${esc(s.lead)}</p>
    </div>
    <div class="shots" data-tabs>
      <div class="shots__tabs" role="tablist" aria-label="${esc(s.tabsLabel)}" hidden>
        ${names.map((n, i) => `<button type="button" role="tab" id="tab-${n}" aria-controls="panel-${n}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(s[n].tab)}</button>`).join("\n        ")}
      </div>
      ${names
        .map(
          (n) => `<figure class="shot" id="panel-${n}" role="tabpanel" aria-labelledby="tab-${n}">
        <div class="shot__frame">${screen(t, lang, n)}</div>
        <figcaption>${esc(s[n].caption)}</figcaption>
      </figure>`,
        )
        .join("\n      ")}
    </div>
    <p class="fineprint">${esc(s.disclaimer)}</p>
  </div>
</section>`;
}

function privacy(t) {
  const p = t.privacy;
  const col = (cls, ic, block) => `<div class="pcol ${cls}">
        <h3>${icon(ic)}<span>${esc(block.title)}</span></h3>
        <ul>${block.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
      </div>`;
  return `<section class="section section--dark" id="privacy" aria-labelledby="privacy-title">
  <div class="wrap">
    <div class="section__head">
      <p class="kicker">${esc(p.kicker)}</p>
      <h2 id="privacy-title">${esc(p.title)}</h2>
      <p class="section__lead">${esc(p.lead)}</p>
    </div>
    <div class="pcols">
      ${col("pcol--stays", "monitor", p.stays)}
      ${col("pcol--leaves", "send", p.leaves)}
    </div>
    <p class="note note--dark">${icon("shield")}<span>${esc(p.note)}</span></p>
  </div>
</section>`;
}

/** Rândul unei variante de descărcare; aceeași logică e în assets/site.js (redesenare la rulare). */
function variantRow(t, item) {
  const v = t.download.variants[item.id];
  const url = fill(item.url, { version: downloads.version });
  const action = item.published
    ? `<a class="btn btn--secondary btn--sm" href="${esc(url)}" data-dl>${icon("download")}<span>${esc(t.download.get)}</span></a>`
    : `<span class="soon" title="${esc(t.download.soonTitle)}">${esc(t.download.soon)}</span>`;
  return `<li class="variant" data-variant="${esc(item.id)}"><span class="variant__name">${esc(v.name)}</span><span class="variant__hint">${esc(v.hint)}</span>${action}</li>`;
}

function download(t) {
  const d = t.download;
  const groups = ["mac", "win", "linux"];
  const osIcon = { mac: "monitor", win: "monitor", linux: "monitor" };
  const steps = (k) => `<div class="unsigned__col"><h4>${esc(d.unsigned[k].title)}</h4><ol>${d.unsigned[k].steps.map((s) => `<li>${s}</li>`).join("")}</ol></div>`;
  return `<section class="section section--download" id="download" aria-labelledby="download-title">
  <div class="wrap">
    <div class="section__head">
      <p class="kicker">${esc(d.kicker)}</p>
      <h2 id="download-title">${esc(d.title)}</h2>
      <p class="section__lead">${esc(d.lead)}</p>
    </div>
    <div class="reco" data-reco hidden aria-live="polite"></div>
    <div class="dl" data-dl-root data-version-label="${esc(d.version)}">
      <h3 class="dl__title">${esc(d.allTitle)} <span class="dl__version" data-version>${esc(fill(d.version, { version: downloads.version }))}</span></h3>
      <div class="dl__grid">
        ${groups
          .map(
            (g) => `<div class="dl__os" data-os="${g}">
          <h4>${icon(osIcon[g])}<span>${esc(d.osNames[g])}</span></h4>
          <ul>${downloads.items.filter((i) => i.os === g).map((i) => variantRow(t, i)).join("")}</ul>
        </div>`,
          )
          .join("\n        ")}
      </div>
      <p class="dl__none" data-none${downloads.items.some((i) => i.published) ? " hidden" : ""}>${esc(d.noneYet)}</p>
    </div>
    <div class="unsigned">
      <h3>${icon("info")}<span>${esc(d.unsigned.title)}</span></h3>
      <p>${esc(d.unsigned.lead)}</p>
      <div class="unsigned__cols">${steps("mac")}${steps("win")}${steps("linux")}</div>
    </div>
    <div class="reqs">
      <h3>${esc(d.reqs.title)}</h3>
      <ul>${d.reqs.items.map((i) => `<li>${i}</li>`).join("")}</ul>
    </div>
  </div>
</section>`;
}

function footer(t, lang) {
  const f = t.footer;
  return `<footer class="foot">
  <div class="wrap foot__inner">
    <div class="foot__brand"><img src="{{ROOT}}assets/img/icon.svg" alt="" width="28" height="28"><span><b>AloBoss</b><br>${esc(f.tagline)}</span></div>
    <nav class="foot__langs" aria-label="${esc(f.languages)}"><ul>${LANGS.map((l) => `<li><a href="{{ROOT}}${l}/" hreflang="${l}" lang="${l}" data-lang="${l}"${l === lang ? ' aria-current="page"' : ""}>${esc(T[l].meta.langName)}</a></li>`).join("")}</ul></nav>
    <p class="foot__made">${esc(f.madeBy)} <a href="https://krakiun.com">krakiun.com</a></p>
  </div>
</footer>`;
}

// ---------------------------------------------------------------------------
// Documentul
// ---------------------------------------------------------------------------

function head(t, lang, { canonical, alternates, noindex = false, root }) {
  const m = t.meta;
  const og = `${BASE}assets/img/og.jpg`;
  const alts = alternates
    ? [...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${BASE}${l}/">`), `<link rel="alternate" hreflang="x-default" href="${BASE}">`].join("\n  ")
    : "";
  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "AloBoss",
    applicationCategory: "BusinessApplication",
    operatingSystem: "macOS, Windows, Linux",
    description: m.description,
    url: canonical,
    inLanguage: lang,
    softwareVersion: downloads.version,
    creator: { "@type": "Organization", name: "krakiun.com", url: "https://krakiun.com" },
  };
  return `<meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(m.title)}</title>
  <meta name="description" content="${esc(m.description)}">
  ${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canonical}">`}
  ${alts}
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f4f6fa" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0b1120" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="AloBoss">
  <meta property="og:title" content="${esc(m.ogTitle)}">
  <meta property="og:description" content="${esc(m.ogDescription)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${og}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="AloBoss">
  <meta property="og:locale" content="${m.ogLocale}">
  ${LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${T[l].meta.ogLocale}">`).join("\n  ")}
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${root}assets/img/icon.svg" type="image/svg+xml">
  <link rel="icon" href="${root}assets/img/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="${root}assets/img/apple-touch-icon.png">
  <link rel="preload" href="${root}assets/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${root}assets/fonts/inter-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${root}assets/site.css">
  ${noindex ? "" : `<script type="application/ld+json">${JSON.stringify(ld)}</script>`}`;
}

function page(lang) {
  const t = T[lang];
  const root = "../";
  const html = `<!doctype html>
<html lang="${t.meta.htmlLang}">
<head>
  ${head(t, lang, { canonical: `${BASE}${lang}/`, alternates: true, root })}
  <script src="${root}assets/site.js" defer></script>
</head>
<body data-lang="${lang}">
${header(t, lang)}
<main id="main">
${hero(t)}
${how(t)}
${features(t)}
${screens(t, lang)}
${privacy(t)}
${download(t)}
</main>
${footer(t, lang)}
<script type="application/json" id="i18n-download">${JSON.stringify({
    recommended: t.download.recommended,
    detected: t.download.detected,
    detectedArm: t.download.detectedArm,
    detectedIntel: t.download.detectedIntel,
    macUnsure: t.download.macUnsure,
    mobile: t.download.mobile,
    unknown: t.download.unknown,
    version: t.download.version,
    soon: t.download.soon,
    soonTitle: t.download.soonTitle,
    get: t.download.get,
    loadError: t.download.loadError,
    variants: t.download.variants,
    osNames: t.download.osNames,
  }).replace(/</g, "\\u003c")}</script>
<script type="application/json" id="downloads-fallback">${JSON.stringify(downloads).replace(/</g, "\\u003c")}</script>
</body>
</html>
`;
  return html.replaceAll("{{ROOT}}", root);
}

/** Rădăcina: alege limba (preferința ținută minte, apoi browserul) și trimite la pagina ei. */
function rootPage() {
  const t = T[config.fallbackLanguage];
  const links = LANGS.map((l) => `<li><a href="./${l}/" hreflang="${l}" lang="${l}" data-lang="${l}">${esc(T[l].meta.langName)}</a></li>`).join("");
  return `<!doctype html>
<html lang="${t.meta.htmlLang}">
<head>
  ${head(t, config.fallbackLanguage, { canonical: BASE, alternates: true, root: "./" })}
  <script>
    (function () {
      var langs = ${JSON.stringify(LANGS)}, pick = null;
      try { pick = localStorage.getItem("aloboss-lang"); } catch (e) {}
      if (langs.indexOf(pick) < 0) {
        pick = null;
        var prefs = navigator.languages || [navigator.language || ""];
        for (var i = 0; i < prefs.length && !pick; i++) {
          var code = String(prefs[i]).toLowerCase().split("-")[0];
          if (langs.indexOf(code) >= 0) pick = code;
        }
      }
      location.replace("./" + (pick || ${JSON.stringify(config.fallbackLanguage)}) + "/" + location.hash);
    })();
  </script>
</head>
<body class="chooser">
  <main class="chooser__box">
    <img src="./assets/img/icon.svg" alt="" width="64" height="64">
    <h1>AloBoss</h1>
    <ul class="chooser__langs">${links}</ul>
  </main>
</body>
</html>
`;
}

/** 404: GitHub Pages o servește la orice adresă greșită, la orice adâncime, deci nu poate folosi căi
 *  relative: stilul e în pagină, iar linkurile duc la adresa de bază din site.config.json. */
function notFoundPage() {
  const blocks = LANGS.map((l) => {
    const n = T[l].notFound;
    return `<section lang="${T[l].meta.htmlLang}"><h2>${esc(n.title)}</h2><p>${esc(n.text)}</p><p><a href="${BASE}${l}/">${esc(n.back)}</a></p></section>`;
  }).join("\n    ");
  const icon = readFileSync(join(SITE, "assets/img/icon.svg"), "utf8").replace(/<\?xml[^>]*>/, "").trim();
  return `<!doctype html>
<html lang="${T[config.fallbackLanguage].meta.htmlLang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <meta name="color-scheme" content="light dark">
  <title>404 · AloBoss</title>
  <link rel="icon" href="${BASE}assets/img/icon.svg" type="image/svg+xml">
  <style>
    :root { color-scheme: light dark; --bg: #f4f6fa; --surface: #fff; --text: #0f172a; --muted: #475569; --accent: #1d4ed8; --border: #e2e8f0; }
    @media (prefers-color-scheme: dark) { :root { --bg: #0b1120; --surface: #111827; --text: #f1f5f9; --muted: #a3b1c6; --accent: #93c5fd; --border: #1f2a3d; } }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 32px 20px; background: var(--bg); color: var(--text); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
    main { width: min(640px, 100%); background: var(--surface); border: 1px solid var(--border); border-radius: 18px; padding: 32px; }
    .logo { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 20px; margin-bottom: 8px; }
    .logo svg { width: 44px; height: 44px; }
    .code { font-size: 64px; font-weight: 800; letter-spacing: -0.04em; margin: 8px 0 16px; color: var(--accent); }
    section { border-top: 1px solid var(--border); padding: 14px 0 4px; }
    h2 { margin: 0 0 4px; font-size: 17px; }
    p { margin: 0 0 8px; color: var(--muted); }
    a { color: var(--accent); font-weight: 600; }
    a:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 4px; }
  </style>
</head>
<body>
  <main>
    <div class="logo">${icon.replace("<svg ", '<svg aria-hidden="true" focusable="false" ')}<span>AloBoss</span></div>
    <div class="code" aria-hidden="true">404</div>
    ${blocks}
  </main>
</body>
</html>
`;
}

function sitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const alts = [...LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${BASE}${l}/"/>`), `    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE}"/>`].join("\n");
  const urls = LANGS.map((l) => `  <url>\n    <loc>${BASE}${l}/</loc>\n    <lastmod>${today}</lastmod>\n${alts}\n  </url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`;
}

const robots = () => `User-agent: *
Allow: /

Sitemap: ${BASE}sitemap.xml
`;

// ---------------------------------------------------------------------------

function write(rel, content) {
  const p = join(SITE, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
  console.log(`  ${rel}  ${(Buffer.byteLength(content) / 1024).toFixed(1)} KB`);
}

for (const [name, shot] of Object.entries(config.screenshots ?? {})) {
  if (!shot) continue;
  for (const l of LANGS) if (!existsSync(join(SITE, fill(shot, { lang: l })))) throw new Error(`Captura lipsește: ${fill(shot, { lang: l })} (${name})`);
}

console.log(`AloBoss site → ${BASE}`);
write("index.html", rootPage());
for (const l of LANGS) write(`${l}/index.html`, page(l));
write("404.html", notFoundPage());
write("sitemap.xml", sitemap());
write("robots.txt", robots());
