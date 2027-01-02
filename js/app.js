import { compatiblePieces, scoreOutfit, suggestOutfits, swapPiece } from "./engine.js?v=6";
import { forecastFromMeteo } from "./weather.js?v=6";
import { mergeCloset } from "./merge.js?v=6";
import { SEED_URL, autoLoadCloset, mergeSeedIntoCache, readGithubToken } from "./startup.js?v=6";
import {
  acceptWishlistItem,
  archiveItem,
  blankItem,
  lisbonToday,
  lisbonTimestamp,
  logWorn,
  newItemId,
  normalizeCloset,
  rateWear,
  rejectWishlistItem,
  reviewCardFields,
  reviewDeck,
  saveOutfit,
  setStatus,
  toggleFavorite,
  undoWishlistDecision,
  upsertItem,
} from "./model.js?v=6";
import {
  CATEGORIES,
  COLORS,
  FITS,
  FORMALITIES,
  IRONS,
  LAYERS,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  STATUSES,
  TONES,
  WASH_METHODS,
  colorHex,
  imageSrc,
  labelize,
} from "./vocab.js?v=6";

globalThis.ClosetMerge = { mergeCloset };

const STORAGE_KEY = "closet-v1";
const WEATHER_KEY = "closet-weather";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast?latitude=41.4425&longitude=-8.2918&current=temperature_2m,apparent_temperature,precipitation,precipitation_probability&daily=apparent_temperature_mean,precipitation_sum,precipitation_probability_max&timezone=Europe%2FLisbon&forecast_days=1";

const SILHOUETTE = {
  outerwear: '<path d="M40 12c5 7 11 9 18 9l7 58H15l7-58c7 0 13-2 18-9z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M40 14v64M27 38h26" stroke="currentColor" stroke-width="2.2" fill="none"/>',
  coat: '<path d="M40 12c5 7 11 9 18 9l7 58H15l7-58c7 0 13-2 18-9z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M40 14v64M27 38h26" stroke="currentColor" stroke-width="2.2" fill="none"/>',
  puffer: '<path d="M30 16h20l6 62H24L30 16z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M28 34h24M28 48h24M28 62h24" stroke="currentColor" stroke-width="2.2"/>',
  top: '<path d="M28 18 18 28l6 6 4-4v42h24V30l4 4 6-6-10-10c-4 5-8 7-14 7s-10-2-14-7z" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  bottom: '<path d="M30 16h20l4 68H42l-2-40-2 40H26L30 16z" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  shoes: '<path d="M16 46h30l14 6c4 2 6 6 4 8H18c-6 0-10-4-8-10z" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  sneakers: '<path d="M16 46h30l14 6c4 2 6 6 4 8H18c-6 0-10-4-8-10z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M24 46l4 14M34 44l3 16" stroke="currentColor" stroke-width="2.2"/>',
  watch: '<circle cx="40" cy="50" r="14" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M34 18h12l-2 16H36zm0 48h12l-2-16H36zM40 50V42" stroke="currentColor" stroke-width="2.2" fill="none"/>',
  ring: '<ellipse cx="40" cy="58" rx="16" ry="10" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M32 52c2-16 14-16 16 0" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  sunglasses: '<rect x="12" y="42" width="22" height="14" rx="4" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="46" y="42" width="22" height="14" rx="4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M34 48h12M10 46H6M70 46h4" stroke="currentColor" stroke-width="2.2" fill="none"/>',
  chain: '<ellipse cx="28" cy="42" rx="8" ry="12" fill="none" stroke="currentColor" stroke-width="2.2"/><ellipse cx="44" cy="54" rx="8" ry="12" fill="none" stroke="currentColor" stroke-width="2.2"/><ellipse cx="56" cy="40" rx="7" ry="10" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  belt: '<path d="M14 46h52v12H14z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M34 44h12v16H34zM38 52h4" stroke="currentColor" stroke-width="2.2" fill="none"/>',
  accessory: '<circle cx="40" cy="48" r="14" fill="none" stroke="currentColor" stroke-width="2.2"/>',
};

const ICONS = {
  minus: "M5 12h14",
  plus: "M12 5v14M5 12h14",
  close: "M18 6 6 18M6 6l12 12",
  star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  hanger: "M10 6a2 2 0 1 1 2 2v2l-9 6a1 1 0 0 0 .6 2h16.8a1 1 0 0 0 .6-2l-9-6",
  check: "m5 12 5 5L20 7",
  alert: "M12 8v5M12 16.5v.5M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
};

function icon(name) {
  return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
}

function stateHtml(title, text, { kind = "", glyph = "hanger", actions = "" } = {}) {
  return `<div class="ui-state${kind ? ` ui-state--${kind}` : ""}"${kind === "error" ? ' role="alert"' : ""}><span class="ui-state__icon" aria-hidden="true">${icon(glyph)}</span><h2 class="ui-state__title">${title}</h2><p class="ui-state__text">${text}</p>${actions ? `<div class="ui-state__actions">${actions}</div>` : ""}</div>`;
}

const STATUS_TONE = { owned: "success", wishlist: "warning", ordered: "accent" };

function statusPill(status) {
  const tone = STATUS_TONE[status];
  return `ui-pill${tone ? ` ui-pill--${tone}` : ""}`;
}

const SUBCATEGORIES = ["coat", "puffer", "jacket", "shirt-jacket", "t-shirt", "shirt", "turtleneck", "crewneck", "hoodie", "trousers", "chinos", "jeans", "sneakers", "boots", "watch", "chain", "ring", "belt", "sunglasses"];

let state = null;
const ui = {
  view: "today",
  occasion: "everyday",
  weather: { tempC: 16, rain: false, source: "loading", manual: false },
  suggestions: [],
  index: 0,
  savedId: null,
  filters: { status: "owned", category: "all", formality: "all", color: "all", occasion: "all", q: "" },
  sheet: null,
  detailId: null,
  editItem: null,
  imageOverride: undefined,
  swapSlot: null,
  reviewUndo: [],
  loadFailed: false,
};

const SWIPE_PX = 72;
let reviewDrag = null;
let reviewRenderQueued = false;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}

function toast(message) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    el.hidden = true;
  }, 3200);
}

function syncError(error, fallback) {
  const message = String(error?.message || "");
  if (/cancelled/i.test(message)) return "Sync cancelled.";
  if (/token rejected/i.test(message)) return "GitHub didn't accept that token. Connect sync again with a new one.";
  if (/another device|changed again/i.test(message)) return "Your closet changed on another device. Try again.";
  if (/fetch|network|load failed/i.test(message)) return "Couldn't reach GitHub. Check your connection and try again.";
  return fallback;
}

function paintSyncStatus() {
  const pill = document.getElementById("sync-status");
  if (!pill) return;
  const linked = githubLinked();
  pill.textContent = linked ? "Sync on" : "Sync off";
  pill.classList.toggle("ui-pill--success", linked);
}

function githubLinked() {
  return readGithubToken(localStorage);
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    toast("Saved in memory only — this phone is out of storage space.");
  }
}

function currentCtx() {
  return {
    tempC: Number(ui.weather.tempC),
    rain: !!ui.weather.rain,
    occasion: ui.occasion,
    today: lisbonToday(),
    wearLog: state?.wearLog || [],
  };
}

function recompute() {
  if (!state) return;
  ui.suggestions = suggestOutfits(state.items, state.wearLog, currentCtx());
  if (ui.index >= ui.suggestions.length) ui.index = 0;
}

function itemById(id) {
  return state.items.find((item) => item.id === id) || null;
}

function savedOutfit() {
  if (!ui.savedId) return null;
  return state.outfits.find((outfit) => outfit.id === ui.savedId) || null;
}

function slotsFromIds(itemIds) {
  const slots = { outer: null, mid: null, base: null, bottom: null, shoes: null, accessories: [] };
  for (const id of itemIds || []) {
    const piece = itemById(id);
    if (!piece) continue;
    if (piece.category === "accessory") slots.accessories.push(piece);
    else if (piece.category === "bottom") slots.bottom = piece;
    else if (piece.category === "shoes") slots.shoes = piece;
    else if (piece.layer === "mid") slots.mid = piece;
    else if (piece.layer === "outer" || piece.category === "outerwear") slots.outer = piece;
    else slots.base = piece;
  }
  return slots;
}

function activeLook() {
  const saved = savedOutfit();
  if (saved) {
    const slots = slotsFromIds(saved.itemIds);
    const scored = scoreOutfit(slots, currentCtx());
    return {
      ...scored,
      slots,
      itemIds: saved.itemIds.slice(),
      why: saved.notes || scored.why,
      saved,
    };
  }
  return ui.suggestions[ui.index] || null;
}

function prettyDate(iso) {
  const [year, month, day] = String(iso || "").slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return "—";
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function weatherSourceLabel() {
  const city = state?.profile?.city || "Guimarães";
  if (ui.weather.source === "loading") return `Checking ${city}…`;
  if (ui.weather.source === "manual") return "Manual weather";
  if (ui.weather.source === "offline") return "Offline — set the weather yourself";
  return `Live · ${city}`;
}

function placeholderInner(item) {
  const hex = colorHex(item.colors?.primary);
  const icon = SILHOUETTE[item.subCategory] || SILHOUETTE[item.category] || SILHOUETTE.top;
  return `<span class="swatch" style="background:${hex}"></span>
    <svg viewBox="0 0 80 100" aria-hidden="true">${icon}</svg>
    <span class="ph-label">${esc(labelize(item.colors?.primary || "color"))}</span>`;
}

function frameHtml(item, alt) {
  const src = imageSrc(item?.image);
  if (!item) return `<div class="frame"><div class="ph"><span class="ph-label">Missing</span></div></div>`;
  if (!src) return `<div class="frame"><div class="ph">${placeholderInner(item)}</div></div>`;
  return `<div class="frame"><img src="${esc(src)}" alt="${esc(alt || item.name)}" data-ph="1" draggable="false" loading="lazy" decoding="async"><div class="ph" hidden>${placeholderInner(item)}</div></div>`;
}

function carePills(item) {
  const care = item.care || {};
  const pills = [];
  if (care.washTempC != null) pills.push(care.washTempC === 0 ? "No wash" : `${care.washTempC}°`);
  if (care.washMethod) pills.push(labelize(care.washMethod));
  if (care.tumbleDry === false) pills.push("No tumble");
  if (care.tumbleDry === true) pills.push("Tumble dry");
  if (care.iron) pills.push(`Iron ${care.iron}`);
  return pills;
}

function tagsHtml(item) {
  const hex = colorHex(item.colors?.primary);
  const pills = [
    `<span class="ui-pill"><span class="dot" style="background:${hex}"></span>${esc(labelize(item.colors?.primary))}</span>`,
    `<span class="ui-pill">${esc(labelize(item.formality))}</span>`,
  ];
  if (item.fit) pills.push(`<span class="ui-pill">${esc(labelize(item.fit))}</span>`);
  for (const care of carePills(item).slice(0, 2)) pills.push(`<span class="ui-pill">${esc(care)}</span>`);
  if (item.status && item.status !== "owned") pills.push(`<span class="${statusPill(item.status)}">${esc(labelize(item.status))}</span>`);
  return `<div class="tags">${pills.join("")}</div>`;
}

function tileHtml(item, slot, label) {
  if (!item) return "";
  return `<button type="button" class="tile" data-action="swap" data-slot="${esc(slot)}">
    ${frameHtml(item)}
    <p class="ui-eyebrow">${esc(label)}</p>
    <p class="piece-name">${esc(item.name)}</p>
    <p class="piece-sub">${esc(labelize(item.subCategory || item.category))}</p>
    ${tagsHtml(item)}
  </button>`;
}

function lookTiles(look) {
  const slots = look.slots;
  const tiles = [];
  if (slots.outer) tiles.push(tileHtml(slots.outer, "outer", "Outerwear"));
  if (slots.mid) tiles.push(tileHtml(slots.mid, "mid", "Mid layer"));
  if (slots.base) tiles.push(tileHtml(slots.base, "base", "Top"));
  if (slots.bottom) tiles.push(tileHtml(slots.bottom, "bottom", "Bottom"));
  if (slots.shoes) tiles.push(tileHtml(slots.shoes, "shoes", "Shoes"));
  (slots.accessories || []).forEach((item, index) => {
    tiles.push(tileHtml(item, `accessory:${index}`, labelize(item.subCategory || "Accessory")));
  });
  return tiles.join("");
}

function safeHref(url) {
  return /^https?:\/\//i.test(url || "") ? url : "";
}

function lookHtml() {
  const look = activeLook();
  if (!look) {
    if (ui.loadFailed && !state.items.length) {
      return stateHtml("Couldn't load your wardrobe", "Check your connection and try again.", { kind: "error", glyph: "alert", actions: `<button type="button" class="ui-btn" data-action="retry">Try again</button>` });
    }
    return stateHtml("Nothing fits this brief", "No owned pieces match this occasion and temperature. Try Everyday, or move the temperature a little.");
  }
  const saved = look.saved;
  const unowned = (look.itemIds || []).map(itemById).filter((item) => item && item.status !== "owned");
  const ranks = ui.savedId ? "" : `<div class="ui-tabs ranks" role="tablist" aria-label="Suggested looks">${ui.suggestions.map((outfit, index) => `<button type="button" class="ui-tab" role="tab" data-action="rank" data-index="${index}" aria-label="Look ${index + 1}" aria-selected="${index === ui.index ? "true" : "false"}">${index + 1}</button>`).join("")}</div>`;
  const banner = saved
    ? `<div class="ui-banner"><span><strong>${esc(saved.name)}</strong>${unowned.length ? " · includes pieces that are not owned yet." : ""}</span><button type="button" class="ui-btn ui-btn-ghost" data-action="clear-saved">Back to suggestions</button></div>`
    : "";
  return `${banner}${ranks}<p class="hint ui-muted">Tap a piece to swap it.</p><div class="board" id="look-board">${lookTiles(look)}</div><p class="why">${esc(look.why || "")}</p><div class="actions"><button type="button" class="ui-btn" data-action="log">Log as worn today</button><button type="button" class="ui-btn ui-btn-ghost" data-action="open-save">Save outfit</button><button type="button" class="ui-btn ui-btn-ghost" data-action="open-saved">Saved outfits</button></div>`;
}

function todayHtml() {
  const temp = Math.round(Number(ui.weather.tempC));
  return `<section class="ui-main ui-main--wide ui-stack" id="view-today">
    <section class="ui-card ui-stack weather">
      <div class="weather-top">
        <div>
          <p class="ui-eyebrow">Today</p>
          <p class="temp-readout" id="temp-readout">${temp}°C</p>
          <p class="weather-source ui-muted" id="weather-source">${esc(weatherSourceLabel())}</p>
        </div>
      </div>
      <div class="weather-controls">
        <button type="button" class="ui-btn ui-btn-ghost stepper" data-action="temp-step" data-delta="-1" aria-label="Cooler">${icon("minus")}</button>
        <input class="temp-slider" id="temp" type="range" min="-5" max="38" step="1" value="${temp}" aria-label="Temperature" />
        <button type="button" class="ui-btn ui-btn-ghost stepper" data-action="temp-step" data-delta="1" aria-label="Warmer">${icon("plus")}</button>
      </div>
      <div class="ui-row">
        <button type="button" class="ui-chip" id="rain-toggle" data-action="rain" aria-pressed="${ui.weather.rain ? "true" : "false"}">${ui.weather.rain ? "Rain" : "Dry"}</button>
        <button type="button" class="ui-btn ui-btn-quiet" data-action="use-live">Use live weather</button>
      </div>
    </section>
    <div class="chips" role="group" aria-label="Occasion">${OCCASIONS.map((occasion) => `<button type="button" class="ui-chip" data-action="occasion" data-occasion="${esc(occasion)}" aria-pressed="${ui.occasion === occasion ? "true" : "false"}">${esc(labelize(occasion))}</button>`).join("")}</div>
    <div id="look-root" class="ui-stack">${lookHtml()}</div>
  </section>`;
}

function filteredItems() {
  const filters = ui.filters;
  const query = filters.q.trim().toLowerCase();
  return state.items.filter((item) => {
    if (filters.status !== "all" && item.status !== filters.status) return false;
    if (filters.category !== "all" && item.category !== filters.category) return false;
    if (filters.formality !== "all" && item.formality !== filters.formality) return false;
    if (filters.color !== "all" && item.colors?.primary !== filters.color) return false;
    if (filters.occasion !== "all" && !(item.occasions || []).includes(filters.occasion)) return false;
    if (!query) return true;
    const hay = [item.name, item.care?.brand, item.subCategory, item.colors?.primary, item.pairing?.notes, ...(item.occasions || [])].join(" ").toLowerCase();
    return hay.includes(query);
  }).sort((a, b) => Number(b.meta?.favorite) - Number(a.meta?.favorite) || a.name.localeCompare(b.name));
}

function chipRow(label, key, options) {
  const current = ui.filters[key];
  return `<div class="chips" role="group" aria-label="${esc(label)}">${options.map(([value, text]) => `<button type="button" class="ui-chip" data-action="filter" data-key="${esc(key)}" data-value="${esc(value)}" aria-pressed="${current === value ? "true" : "false"}">${esc(text)}</button>`).join("")}</div>`;
}

function pendingReviewCount() {
  return reviewDeck(state?.items || []).length;
}

function reviewEntryHtml() {
  const count = pendingReviewCount();
  if (!count && ui.filters.status !== "wishlist") return "";
  const label = count === 1 ? "Review 1 suggestion" : `Review ${count} suggestions`;
  return `<a class="ui-btn ui-btn-ghost ui-btn--block" href="#review" data-action="open-review">${esc(label)}</a>`;
}

function closetHtml() {
  const items = filteredItems();
  const counts = STATUSES.map((status) => [status, state.items.filter((item) => item.status === status).length]);
  return `<section class="ui-main ui-main--wide ui-stack" id="view-closet">
    ${reviewEntryHtml()}
    <div class="toolbar">
      <input class="ui-input search" id="search" type="search" placeholder="Search name, brand, color" value="${esc(ui.filters.q)}" aria-label="Search wardrobe" />
      <button type="button" class="ui-btn" data-action="open-new">Add</button>
    </div>
    ${chipRow("Status", "status", [["all", "All"], ...counts.map(([status, count]) => [status, `${labelize(status)} ${count}`])])}
    ${chipRow("Category", "category", [["all", "All"], ...CATEGORIES.map((category) => [category, labelize(category)])])}
    <div class="ui-row">
      <button type="button" class="ui-btn ui-btn-ghost" data-action="open-filters">Formality, color, occasion</button>
      <p class="ui-muted" id="result-count" role="status">${items.length} pieces</p>
    </div>
    <div class="grid" id="grid-root">${gridHtml(items)}</div>
  </section>`;
}

function gridHtml(items) {
  return items.map(cardHtml).join("") || stateHtml("No pieces found", "No pieces match these filters. Try another search or filter.");
}

function cardHtml(item) {
  return `<button type="button" class="card-hit catalog-card" data-action="open-detail" data-id="${esc(item.id)}">
    ${frameHtml(item)}
    <p class="piece-name">${esc(item.name)}</p>
    <div class="tags">
      <span class="ui-pill"><span class="dot" style="background:${colorHex(item.colors?.primary)}"></span>${esc(labelize(item.colors?.primary))}</span>
      <span class="ui-pill">${esc(labelize(item.formality))}</span>
      <span class="${statusPill(item.status)}">${esc(labelize(item.status))}</span>
    </div>
  </button>`;
}

function historyHtml() {
  const entries = state.wearLog.map((entry, index) => ({ entry, index })).sort((a, b) => {
    if (a.entry.date === b.entry.date) return b.index - a.index;
    return a.entry.date < b.entry.date ? 1 : -1;
  });
  if (!entries.length) {
    return `<section class="ui-main ui-main--wide ui-stack" id="view-history">${stateHtml("No wears yet", "Log today's look and it will show up here, newest first.", { actions: `<button type="button" class="ui-btn" data-action="view" data-view="today">Go to Today</button>` })}</section>`;
  }
  return `<section class="ui-main ui-main--wide ui-stack" id="view-history"><div class="ui-stack">${entries.map(({ entry }) => historyCard(entry)).join("")}</div></section>`;
}

function historyCard(entry) {
  const pieces = (entry.itemIds || []).map((id) => itemById(id)).filter(Boolean);
  const stars = [1, 2, 3, 4, 5].map((star) => `<button type="button" class="ui-icon-btn star" data-action="rate" data-id="${esc(entry.id)}" data-star="${star}" aria-pressed="${entry.rating >= star ? "true" : "false"}" aria-label="${star} star${star === 1 ? "" : "s"}">${icon("star")}</button>`).join("");
  const chips = (entry.itemIds || []).map((id) => {
    const piece = itemById(id);
    const name = piece?.name || id;
    const dot = piece ? `<span class="dot" style="background:${colorHex(piece.colors?.primary)}"></span>` : "";
    return `<button type="button" class="ui-chip mini-chip" data-action="open-detail" data-id="${esc(id)}">${dot}${esc(name)}</button>`;
  }).join("");
  return `<article class="ui-card history-card">
    <p class="ui-eyebrow">${esc(prettyDate(entry.date))}</p>
    <h2>${esc(labelize(entry.occasion || "everyday"))}</h2>
    <p class="ui-muted">${entry.tempC == null ? "Weather not recorded" : `${esc(entry.tempC)}°C · ${entry.rain ? "rain" : "dry"}`}${entry.notes ? ` · ${esc(entry.notes)}` : ""}</p>
    <div class="ui-row">${chips}</div>
    ${pieces.length ? `<div class="grid grid--thumbs">${pieces.slice(0, 4).map((piece) => `<div>${frameHtml(piece)}</div>`).join("")}</div>` : ""}
    <div class="stars" role="group" aria-label="Rating">${stars}</div>
  </article>`;
}

function formatPrice(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  return Number.isInteger(number) ? `€${number}` : `€${number.toFixed(2)}`;
}

function reviewCardHtml(item, remaining) {
  const fields = reviewCardFields(item);
  const facts = [];
  if (fields.brand) facts.push(`<span class="ui-pill">${esc(fields.brand)}</span>`);
  if (fields.size) facts.push(`<span class="ui-pill">Size ${esc(fields.size)}</span>`);
  if (fields.priceEur != null) facts.push(`<span class="ui-pill">${esc(formatPrice(fields.priceEur))}</span>`);
  return `<article class="review-card ui-card" data-id="${esc(item.id)}" tabindex="0">
    <span class="swipe-stamp swipe-stamp--keep" aria-hidden="true">Keep</span>
    <span class="swipe-stamp swipe-stamp--drop" aria-hidden="true">Drop</span>
    <p class="ui-eyebrow review-count">${remaining} left</p>
    ${frameHtml(item, fields.name)}
    <h2 class="review-name">${esc(fields.name)}</h2>
    ${facts.length ? `<div class="tags">${facts.join("")}</div>` : ""}
    ${fields.reason ? `<p class="review-reason">${esc(fields.reason)}</p>` : ""}
    ${fields.productUrl ? `<p class="review-link"><a class="link" href="${esc(fields.productUrl)}" target="_blank" rel="noopener noreferrer">Product page</a></p>` : ""}
  </article>`;
}

function reviewHtml() {
  const deck = reviewDeck(state.items);
  const undoDisabled = ui.reviewUndo.length ? "" : " disabled";
  const body = deck.length
    ? `${reviewCardHtml(deck[0], deck.length)}
      <p class="gesture-hint ui-muted">Swipe right to keep · left to drop</p>`
    : stateHtml("You're all caught up", "No wishlist suggestions are waiting. New suggestions will show up here.", { glyph: "check" });
  return `<section class="ui-main view-review" id="view-review">
    <div class="review-head">
      <div>
        <p class="ui-eyebrow">Wishlist</p>
        <h2>Review suggestions</h2>
      </div>
      <a class="ui-btn ui-btn-ghost" href="#closet" data-action="close-review">Wishlist</a>
    </div>
    <div class="review-deck" id="review-deck">${body}</div>
    <div class="review-actions">
      <button type="button" class="ui-btn ui-btn-danger" data-action="review-reject"${deck.length ? "" : " disabled"}>Reject</button>
      <button type="button" class="ui-btn ui-btn-ghost" data-action="review-undo"${undoDisabled}>Undo</button>
      <button type="button" class="ui-btn" data-action="review-accept"${deck.length ? "" : " disabled"}>Accept</button>
    </div>
  </section>`;
}

function viewHtml() {
  if (!state) return `<section class="ui-main ui-main--wide ui-stack"><div class="ui-state ui-state--loading" role="status"><p class="ui-state__text">Loading wardrobe…</p></div></section>`;
  if (ui.view === "review") return reviewHtml();
  if (ui.view === "closet") return closetHtml();
  if (ui.view === "history") return historyHtml();
  return todayHtml();
}

function sheetWrap(title, body) {
  return `<div class="sheet-back" data-action="sheet-back"><section class="ui-dialog sheet" tabindex="-1" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-head"><h2>${esc(title)}</h2><button type="button" class="ui-icon-btn" data-action="close" aria-label="Close">${icon("close")}</button></div>${body}</section></div>`;
}

function detailHtml(item) {
  const care = item.care || {};
  const weather = item.weather || {};
  const pairing = item.pairing || {};
  const meta = item.meta || {};
  const lines = [
    care.brand || "Unbranded",
    [care.size, care.fabric].filter(Boolean).join(" · "),
    care.washTempC == null ? "" : care.washTempC === 0 ? "Do not machine wash" : `Wash ${care.washTempC}°C${care.washMethod ? ` · ${labelize(care.washMethod)}` : ""}`,
    care.tumbleDry == null ? "" : care.tumbleDry ? "Tumble dry allowed" : "Do not tumble dry",
    care.iron ? `Iron ${care.iron}` : "",
    care.notes || "",
  ].filter(Boolean);
  const range = weather.tempMinC == null && weather.tempMaxC == null
    ? "Any temperature"
    : `${weather.tempMinC ?? "–"}–${weather.tempMaxC ?? "–"}°C`;
  return sheetWrap(item.name, `
    <div class="detail-hero">${frameHtml(item)}</div>
    <div class="tags">
      <span class="${statusPill(item.status)}">${esc(labelize(item.status))}</span>
      <span class="ui-pill">${esc(labelize(item.category))}${item.subCategory ? ` · ${esc(labelize(item.subCategory))}` : ""}</span>
      <span class="ui-pill">${esc(labelize(item.formality))}</span>
      ${item.fit ? `<span class="ui-pill">${esc(labelize(item.fit))}</span>` : ""}
      <span class="ui-pill"><span class="dot" style="background:${colorHex(item.colors?.primary)}"></span>${esc(labelize(item.colors?.primary))} · ${esc(labelize(item.colors?.tone))} · ${esc(labelize(item.colors?.pattern))}</span>
    </div>
    <div class="ui-card ui-card--inset care-label"><strong class="ui-eyebrow">Care label</strong>${lines.map((line) => `<p>${esc(line)}</p>`).join("")}</div>
    <div class="block"><h3 class="ui-eyebrow">Weather</h3><p class="ui-muted">${esc(range)} · ${weather.rainOk ? "Rain ok" : "Avoid rain"} · ${weather.windOk ? "Wind ok" : "Avoid wind"}</p><div class="tags">${(weather.seasons || []).map((season) => `<span class="ui-pill">${esc(labelize(season))}</span>`).join("")}</div></div>
    <div class="block"><h3 class="ui-eyebrow">Occasions</h3><div class="tags">${(item.occasions || []).map((occasion) => `<span class="ui-pill">${esc(labelize(occasion))}</span>`).join("") || "<span class='ui-muted'>None</span>"}</div></div>
    <div class="block"><h3 class="ui-eyebrow">Pairing</h3><p>${esc(pairing.notes || "No styling note yet.")}</p><p class="ui-muted">Works with ${esc((pairing.pairsWellWith || []).join(", ") || "—")}</p><p class="ui-muted">Avoid ${esc((pairing.avoidWith || []).join(", ") || "—")}</p></div>
    <div class="block"><h3 class="ui-eyebrow">Wear</h3><p>${meta.wearCount || 0} wears · last ${meta.lastWornAt ? esc(prettyDate(meta.lastWornAt)) : "not worn yet"}${meta.favorite ? " · favorite" : ""}</p>${meta.priceEur != null ? `<p>${esc(meta.priceEur)} EUR</p>` : ""}${safeHref(meta.productUrl) ? `<p><a class="link" href="${esc(safeHref(meta.productUrl))}" target="_blank" rel="noopener noreferrer">Product page</a></p>` : ""}</div>
    <div class="ui-stack">
      <button type="button" class="ui-btn ui-btn-ghost" data-action="favorite" data-id="${esc(item.id)}">${meta.favorite ? "Unfavorite" : "Favorite"}</button>
      ${item.status !== "owned" ? `<button type="button" class="ui-btn" data-action="mark-owned" data-id="${esc(item.id)}">Mark as owned</button>` : ""}
      <button type="button" class="ui-btn" data-action="open-edit" data-id="${esc(item.id)}">Edit piece</button>
      ${item.status !== "archived" ? `<button type="button" class="ui-btn ui-btn-danger" data-action="archive" data-id="${esc(item.id)}">Archive</button>` : ""}
    </div>`);
}

function optionList(values, selected, labels = {}) {
  return values.map((value) => `<option value="${esc(value)}"${value === selected ? " selected" : ""}>${esc(labels[value] || labelize(value))}</option>`).join("");
}

function checks(name, values, selected) {
  const set = new Set(selected || []);
  return `<div class="check-grid">${values.map((value) => `<label><input type="checkbox" name="${esc(name)}" value="${esc(value)}"${set.has(value) ? " checked" : ""} />${esc(labelize(value))}</label>`).join("")}</div>`;
}

function editHtml() {
  const item = ui.editItem;
  const creating = !state.items.some((row) => row.id === item.id);
  const pathOverride = ui.imageOverride && !String(ui.imageOverride).startsWith("data:") ? ui.imageOverride : "";
  const imageValue = ui.imageOverride === null ? "" : pathOverride || (item.image && !String(item.image).startsWith("data:") ? item.image : "");
  const preview = ui.imageOverride === null ? null : (ui.imageOverride || item.image);
  const previewItem = preview ? { ...item, image: preview } : null;
  return sheetWrap(creating ? "Add piece" : "Edit piece", `
    <form id="piece-form" class="ui-stack">
      <div class="form-grid two">
        <label class="ui-field ui-label">Name<input class="ui-input" name="name" required value="${esc(item.name)}" /></label>
        <label class="ui-field ui-label">Status<select class="ui-input" name="status">${optionList(STATUSES, item.status)}</select></label>
        <label class="ui-field ui-label">Category<select class="ui-input" name="category">${optionList(CATEGORIES, item.category)}</select></label>
        <label class="ui-field ui-label">Subcategory<input class="ui-input" name="subCategory" list="subcats" value="${esc(item.subCategory || "")}" /></label>
        <label class="ui-field ui-label">Layer<select class="ui-input" name="layer"><option value="">None</option>${optionList(LAYERS, item.layer || "")}</select></label>
        <label class="ui-field ui-label">Formality<select class="ui-input" name="formality">${optionList(FORMALITIES, item.formality)}</select></label>
        <label class="ui-field ui-label">Fit<select class="ui-input" name="fit"><option value="">None</option>${optionList(FITS, item.fit || "")}</select></label>
        <label class="ui-field ui-label">Primary color<select class="ui-input" name="primary">${optionList(COLORS, item.colors?.primary || "black")}</select></label>
        <label class="ui-field ui-label">Tone<select class="ui-input" name="tone">${optionList(TONES, item.colors?.tone || "neutral")}</select></label>
        <label class="ui-field ui-label">Pattern<select class="ui-input" name="pattern">${optionList(PATTERNS, item.colors?.pattern || "solid")}</select></label>
      </div>
      <label class="ui-field ui-label">Secondary colors<input class="ui-input" name="secondary" value="${esc((item.colors?.secondary || []).join(", "))}" placeholder="white, navy" /></label>
      <datalist id="subcats">${SUBCATEGORIES.map((value) => `<option value="${esc(value)}"></option>`).join("")}</datalist>
      <div class="block"><h3 class="ui-eyebrow">Care label</h3><div class="form-grid two">
        <label class="ui-field ui-label">Brand<input class="ui-input" name="brand" value="${esc(item.care?.brand || "")}" /></label>
        <label class="ui-field ui-label">Size<input class="ui-input" name="size" value="${esc(item.care?.size || "")}" /></label>
        <label class="ui-field ui-label">Fabric<input class="ui-input" name="fabric" value="${esc(item.care?.fabric || "")}" /></label>
        <label class="ui-field ui-label">Wash °C<input class="ui-input" name="washTempC" inputmode="numeric" value="${item.care?.washTempC ?? ""}" /></label>
        <label class="ui-field ui-label">Wash method<select class="ui-input" name="washMethod"><option value="">Unknown</option>${optionList(WASH_METHODS, item.care?.washMethod || "")}</select></label>
        <label class="ui-field ui-label">Tumble dry<select class="ui-input" name="tumbleDry"><option value="">Unknown</option><option value="yes"${item.care?.tumbleDry === true ? " selected" : ""}>Yes</option><option value="no"${item.care?.tumbleDry === false ? " selected" : ""}>No</option></select></label>
        <label class="ui-field ui-label">Iron<select class="ui-input" name="iron"><option value="">Unknown</option>${optionList(IRONS, item.care?.iron || "")}</select></label>
      </div><label class="ui-field ui-label">Care notes<textarea class="ui-input" name="careNotes">${esc(item.care?.notes || "")}</textarea></label></div>
      <div class="block"><h3 class="ui-eyebrow">Weather</h3>
        <div class="ui-field" role="group" aria-labelledby="seasons-label"><span class="ui-label" id="seasons-label">Seasons</span>${checks("season", SEASONS, item.weather?.seasons)}</div>
        <div class="form-grid two">
          <label class="ui-field ui-label">Min °C<input class="ui-input" name="tempMinC" inputmode="numeric" value="${item.weather?.tempMinC ?? ""}" /></label>
          <label class="ui-field ui-label">Max °C<input class="ui-input" name="tempMaxC" inputmode="numeric" value="${item.weather?.tempMaxC ?? ""}" /></label>
        </div>
        <div class="check-grid">
          <label><input type="checkbox" name="rainOk"${item.weather?.rainOk ? " checked" : ""} /> Rain ok</label>
          <label><input type="checkbox" name="windOk"${item.weather?.windOk ? " checked" : ""} /> Wind ok</label>
          <label><input type="checkbox" name="favorite"${item.meta?.favorite ? " checked" : ""} /> Favorite</label>
        </div>
      </div>
      <div class="block"><h3 class="ui-eyebrow">Occasions</h3>${checks("occasion", OCCASIONS, item.occasions)}</div>
      <div class="block"><h3 class="ui-eyebrow">Pairing</h3>
        <label class="ui-field ui-label">Pairs well with<input class="ui-input" name="pairsWellWith" value="${esc((item.pairing?.pairsWellWith || []).join(", "))}" placeholder="ids, colors, or subcategories" /></label>
        <label class="ui-field ui-label">Avoid with<input class="ui-input" name="avoidWith" value="${esc((item.pairing?.avoidWith || []).join(", "))}" /></label>
        <label class="ui-field ui-label">Styling notes<textarea class="ui-input" name="pairingNotes">${esc(item.pairing?.notes || "")}</textarea></label>
      </div>
      <div class="block"><h3 class="ui-eyebrow">Photo</h3>
        <div id="image-preview" class="preview-frame">${previewItem ? frameHtml(previewItem) : ""}</div>
        <label class="ui-field ui-label">Image path or URL<input class="ui-input" name="image" value="${esc(imageValue)}" placeholder="images/${esc(item.id)}.webp" /></label>
        <label class="ui-field ui-label">Upload a thumbnail<input class="ui-input" class="file-input" name="file" type="file" accept="image/*" /></label>
        <button type="button" class="ui-btn ui-btn-ghost" data-action="clear-image">Remove image</button>
      </div>
      <div class="form-grid two">
        <label class="ui-field ui-label">Price EUR<input class="ui-input" name="priceEur" inputmode="decimal" value="${item.meta?.priceEur ?? ""}" /></label>
        <label class="ui-field ui-label">Purchased<input class="ui-input" name="purchasedAt" type="date" value="${esc(item.meta?.purchasedAt || "")}" /></label>
      </div>
      <label class="ui-field ui-label">Product URL<input class="ui-input" name="productUrl" value="${esc(item.meta?.productUrl || "")}" /></label>
      <div class="form-actions"><button type="submit" class="ui-btn">Save piece</button></div>
    </form>`);
}

function swapHtml() {
  const look = activeLook();
  const options = look ? compatiblePieces(look, ui.swapSlot, state.items, currentCtx()) : [];
  const body = options.length
    ? `<div class="ui-stack">${options.map((item) => `<button type="button" class="ui-card ui-card--inset swap-row" data-action="pick-swap" data-id="${esc(item.id)}">${frameHtml(item)}<span><strong>${esc(item.name)}</strong><br><span class="ui-muted">${esc(labelize(item.formality))} · ${esc(labelize(item.colors?.primary))}</span></span></button>`).join("")}</div>`
    : stateHtml("No swaps available", "No other owned piece fits this slot without breaking the outfit rules.");
  return sheetWrap(`Swap ${labelize(String(ui.swapSlot || "").split(":")[0])}`, body);
}

function savedHtml() {
  if (!state.outfits.length) return sheetWrap("Saved outfits", stateHtml("No saved outfits", "Save a look from Today and it will live here."));
  const cards = state.outfits.slice().reverse().map((outfit) => {
    const pieces = (outfit.itemIds || []).map((id) => itemById(id)).filter(Boolean);
    return `<article class="ui-card ui-card--inset history-card">
      <h3>${esc(outfit.name)}</h3>
      <p class="ui-muted">${esc((outfit.occasions || []).map(labelize).join(" · "))}</p>
      <p>${esc(outfit.notes || "")}</p>
      <div class="ui-row">${pieces.map((piece) => `<span class="ui-pill mini-chip"><span class="dot" style="background:${colorHex(piece.colors?.primary)}"></span>${esc(piece.name)}</span>`).join("")}</div>
      <div class="ui-row">
        <button type="button" class="ui-btn" data-action="show-saved" data-id="${esc(outfit.id)}">Open look</button>
        <button type="button" class="ui-btn ui-btn-ghost" data-action="log-saved" data-id="${esc(outfit.id)}">Log as worn</button>
      </div>
    </article>`;
  }).join("");
  return sheetWrap("Saved outfits", `<div class="ui-stack">${cards}</div>`);
}

function saveSheetHtml() {
  const look = activeLook();
  const name = `${labelize(ui.occasion)} · ${prettyDate(lisbonToday())}`;
  return sheetWrap("Save outfit", `<form id="outfit-form" class="ui-stack">
    <label class="ui-field ui-label">Name<input class="ui-input" name="name" required value="${esc(name)}" /></label>
    <label class="ui-field ui-label">Notes<textarea class="ui-input" name="notes">${esc(look?.saved?.notes || "")}</textarea></label>
    <button type="submit" class="ui-btn">Add to saved outfits</button>
  </form>`);
}

function filtersHtml() {
  return sheetWrap("More filters", `
    <div class="block"><h3 class="ui-eyebrow">Formality</h3>${chipRow("Formality", "formality", [["all", "All"], ...FORMALITIES.map((value) => [value, labelize(value)])])}</div>
    <div class="block"><h3 class="ui-eyebrow">Color</h3>${chipRow("Color", "color", [["all", "All"], ...COLORS.map((value) => [value, labelize(value)])])}</div>
    <div class="block"><h3 class="ui-eyebrow">Occasion</h3>${chipRow("Occasion", "occasion", [["all", "All"], ...OCCASIONS.map((value) => [value, labelize(value)])])}</div>`);
}

function syncHtml() {
  const linked = githubLinked();
  if (!linked) {
    return sheetWrap("GitHub sync", stateHtml("Connect sync", "Your closet is saved in this browser only. Connect sync to keep it in step across devices. You'll be asked once for a fine-grained GitHub token with Contents access to Dong-Xuyong/progress-sync.", {
      kind: "sync",
      glyph: "link",
      actions: `<button type="button" class="ui-btn" data-action="gh-load">Connect sync</button><button type="button" class="ui-btn ui-btn-ghost" data-action="gh-save">Save to GitHub</button>`,
    }));
  }
  return sheetWrap("GitHub sync", `<div class="ui-stack">
    <p class="ui-muted">Sync is on in this browser. Changes save to GitHub automatically.</p>
    <button type="button" class="ui-btn" data-action="gh-load">Load from GitHub</button>
    <button type="button" class="ui-btn ui-btn-ghost" data-action="gh-save">Save to GitHub</button>
  </div>`);
}

function sheetHtml() {
  if (!ui.sheet || !state) return "";
  if (ui.sheet === "detail") {
    const item = itemById(ui.detailId);
    return item ? detailHtml(item) : "";
  }
  if (ui.sheet === "edit" && ui.editItem) return editHtml();
  if (ui.sheet === "swap") return swapHtml();
  if (ui.sheet === "saved") return savedHtml();
  if (ui.sheet === "save") return saveSheetHtml();
  if (ui.sheet === "filters") return filtersHtml();
  if (ui.sheet === "sync") return syncHtml();
  return "";
}

// Re-rendering replaces the DOM, so remember the focused control and restore it.
function focusKey(el) {
  if (!el?.dataset?.action || el.dataset.action === "sheet-back") return null;
  return [...el.attributes].filter((attr) => attr.name.startsWith("data-")).map((attr) => `[${attr.name}="${CSS.escape(attr.value)}"]`).join("");
}

let sheetOpener = null;

function render() {
  if (reviewDrag) {
    reviewRenderQueued = true;
    return;
  }
  reviewRenderQueued = false;
  document.body.classList.toggle("sheet-open", !!ui.sheet);
  const app = document.getElementById("app");
  const sheets = document.getElementById("sheet-root");
  const focused = document.activeElement;
  const key = focusKey(focused);
  const openSheet = sheets?.querySelector(".sheet");
  const previous = openSheet ? { name: openSheet.dataset.sheet, top: openSheet.scrollTop } : null;
  const chipScroll = [...document.querySelectorAll(".chips")].map((row) => row.scrollLeft);
  if (app) app.innerHTML = viewHtml();
  if (sheets) sheets.innerHTML = sheetHtml();
  document.querySelectorAll(".chips").forEach((row, index) => {
    if (chipScroll[index]) row.scrollLeft = chipScroll[index];
  });
  const sheet = sheets?.querySelector(".sheet");
  if (app) app.inert = !!sheet;
  const nav = document.getElementById("main-nav");
  if (nav) nav.inert = !!sheet;
  if (sheet) {
    sheet.dataset.sheet = ui.sheet;
    if (!previous) sheetOpener = key;
    const same = previous?.name === ui.sheet;
    if (same) sheet.scrollTop = previous.top;
    ((same && key && sheet.querySelector(key)) || sheet).focus({ preventScroll: true });
  } else if (previous) {
    if (sheetOpener) document.querySelector(sheetOpener)?.focus({ preventScroll: true });
    sheetOpener = null;
  } else if (key && !focused.isConnected) {
    document.querySelector(key)?.focus({ preventScroll: true });
  }
  paintSyncStatus();
  document.querySelectorAll("#main-nav button").forEach((button) => {
    const current = ui.view === "review" ? "closet" : ui.view;
    button.setAttribute("aria-current", button.dataset.view === current ? "page" : "false");
  });
  document.body.classList.toggle("review-open", ui.view === "review");
}

function paintLook() {
  const root = document.getElementById("look-root");
  const key = root?.contains(document.activeElement) ? focusKey(document.activeElement) : null;
  if (root) root.innerHTML = lookHtml();
  if (key) root.querySelector(key)?.focus({ preventScroll: true });
  const readout = document.getElementById("temp-readout");
  if (readout) readout.textContent = `${Math.round(ui.weather.tempC)}°C`;
  const source = document.getElementById("weather-source");
  if (source) source.textContent = weatherSourceLabel();
  const rain = document.getElementById("rain-toggle");
  if (rain) {
    rain.setAttribute("aria-pressed", ui.weather.rain ? "true" : "false");
    rain.textContent = ui.weather.rain ? "Rain" : "Dry";
  }
  const slider = document.getElementById("temp");
  if (slider && document.activeElement !== slider) slider.value = String(Math.round(ui.weather.tempC));
}

function paintGrid() {
  const root = document.getElementById("grid-root");
  const items = filteredItems();
  if (root) root.innerHTML = gridHtml(items);
  const count = document.getElementById("result-count");
  if (count) count.textContent = `${items.length} pieces`;
}

function setWeather(partial, manual) {
  ui.weather = { ...ui.weather, ...partial };
  if (manual) {
    ui.weather.manual = true;
    ui.weather.source = "manual";
    localStorage.setItem(WEATHER_KEY, JSON.stringify({ tempC: ui.weather.tempC, rain: ui.weather.rain, manual: true }));
  }
  ui.savedId = null;
  recompute();
  if (ui.view === "today" && !ui.sheet) paintLook();
  else render();
}

function commit(next, message) {
  state = next;
  persist();
  recompute();
  render();
  if (message) toast(message);
  scheduleSync();
}

let syncing = false;
let syncQueued = false;

function applyRemote(remote) {
  if (!remote || typeof remote !== "object") return;
  state = normalizeCloset(mergeCloset(null, state || remote, remote));
  persist();
  recompute();
  if (!ui.sheet || ui.view === "review") render();
}

function scheduleSync() {
  if (!githubLinked() || !globalThis.GhSync) return;
  if (syncing) {
    syncQueued = true;
    return;
  }
  syncing = true;
  globalThis.GhSync.save("closet", () => state, applyRemote, { quiet: true }).then((message) => {
    toast(message);
  }).catch((error) => {
    toast(syncError(error, "Couldn't sync your changes. They're still saved in this browser."));
  }).finally(() => {
    syncing = false;
    if (syncQueued) {
      syncQueued = false;
      scheduleSync();
    }
  });
}

function sameSet(a, b) {
  const left = [...(a || [])].sort().join("|");
  const right = [...(b || [])].sort().join("|");
  return left === right;
}

function logIds(itemIds, occasion) {
  if (!itemIds?.length) return;
  if (state.wearLog.some((entry) => entry.date === lisbonToday() && sameSet(entry.itemIds, itemIds))) {
    toast("That look is already in today's log.");
    return;
  }
  commit(logWorn(state, itemIds, {
    date: lisbonToday(),
    occasion: occasion || ui.occasion,
    tempC: Math.round(ui.weather.tempC),
    rain: ui.weather.rain,
    rating: null,
    notes: "",
    now: lisbonTimestamp(),
  }), "Logged as worn today");
}

function numOrNull(value) {
  if (value == null || String(value).trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function splitList(value) {
  return String(value || "").split(",").map((part) => part.trim()).filter(Boolean);
}

function checkedValues(form, name) {
  return [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);
}

function triBool(value) {
  if (value === "yes") return true;
  if (value === "no") return false;
  return null;
}

async function fileToThumb(file) {
  const bitmap = await createImageBitmap(file);
  const maxEdge = 480;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.fillStyle = "#F5F5F3";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  let quality = 0.68;
  let data = canvas.toDataURL("image/jpeg", quality);
  while (data.length > 90000 && quality > 0.42) {
    quality -= 0.08;
    data = canvas.toDataURL("image/jpeg", quality);
  }
  if (data.length > 140000) throw new Error("That photo is still too large after compression.");
  return data;
}

function readPieceForm(form) {
  const existing = ui.editItem;
  const creating = !state.items.some((row) => row.id === existing.id);
  const name = form.elements.name.value.trim();
  if (!name) return null;
  const typed = form.elements.image.value.trim();
  let image;
  if (typed) image = typed;
  else if (ui.imageOverride !== undefined) image = ui.imageOverride;
  else image = existing.image || null;
  const now = lisbonTimestamp();
  return {
    ...existing,
    id: creating ? newItemId(name, state.items) : existing.id,
    name,
    status: form.elements.status.value,
    category: form.elements.category.value,
    subCategory: form.elements.subCategory.value.trim(),
    layer: form.elements.layer.value || null,
    formality: form.elements.formality.value,
    fit: form.elements.fit.value || null,
    colors: {
      primary: form.elements.primary.value,
      secondary: splitList(form.elements.secondary.value),
      tone: form.elements.tone.value,
      pattern: form.elements.pattern.value,
    },
    care: {
      brand: form.elements.brand.value.trim() || null,
      size: form.elements.size.value.trim() || null,
      fabric: form.elements.fabric.value.trim() || null,
      washTempC: numOrNull(form.elements.washTempC.value),
      washMethod: form.elements.washMethod.value || null,
      tumbleDry: triBool(form.elements.tumbleDry.value),
      iron: form.elements.iron.value || null,
      notes: form.elements.careNotes.value.trim(),
    },
    weather: {
      seasons: checkedValues(form, "season"),
      tempMinC: numOrNull(form.elements.tempMinC.value),
      tempMaxC: numOrNull(form.elements.tempMaxC.value),
      rainOk: form.elements.rainOk.checked,
      windOk: form.elements.windOk.checked,
    },
    occasions: checkedValues(form, "occasion"),
    pairing: {
      pairsWellWith: splitList(form.elements.pairsWellWith.value),
      avoidWith: splitList(form.elements.avoidWith.value),
      notes: form.elements.pairingNotes.value.trim(),
    },
    image,
    meta: {
      ...(existing.meta || {}),
      priceEur: numOrNull(form.elements.priceEur.value),
      productUrl: form.elements.productUrl.value.trim() || null,
      purchasedAt: form.elements.purchasedAt.value || null,
      favorite: form.elements.favorite.checked,
      createdAt: existing.meta?.createdAt || now,
      updatedAt: now,
    },
  };
}

async function loadWeather() {
  try {
    const response = await fetch(WEATHER_URL, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error("weather");
    const forecast = forecastFromMeteo(await response.json());
    if (!forecast) throw new Error("weather");
    if (ui.weather.manual) return;
    ui.weather.tempC = forecast.tempC;
    ui.weather.rain = forecast.rain;
    ui.weather.source = "live";
    recompute();
    if (ui.view === "today" && !ui.sheet) paintLook();
    else if (!ui.sheet) render();
  } catch {
    if (!ui.weather.manual) {
      ui.weather.source = "offline";
      if (ui.view === "today" && !ui.sheet) paintLook();
    }
  }
}

function openEdit(item) {
  ui.editItem = item;
  ui.imageOverride = undefined;
  ui.sheet = "edit";
  render();
}

function currentReviewItem() {
  return reviewDeck(state?.items || [])[0] || null;
}

function setReviewHash(on) {
  const next = on ? "#review" : "";
  if ((location.hash || "") === next) return;
  if (on) location.hash = "review";
  else history.replaceState(null, "", `${location.pathname}${location.search}`);
}

function openReview() {
  ui.view = "review";
  ui.sheet = null;
  ui.filters.status = "wishlist";
  setReviewHash(true);
  render();
}

function closeReview() {
  ui.view = "closet";
  ui.sheet = null;
  ui.filters.status = "wishlist";
  setReviewHash(false);
  render();
}

function decideReview(kind, expectedId) {
  const item = currentReviewItem();
  if (!item) return;
  if (expectedId && item.id !== expectedId) return;
  ui.reviewUndo.push({ id: item.id, status: item.status });
  const now = lisbonTimestamp();
  const next = kind === "accept" ? acceptWishlistItem(state, item.id, now) : rejectWishlistItem(state, item.id, now);
  commit(next, kind === "accept" ? "Kept on the wishlist" : "Archived");
}

function undoReview() {
  const previous = ui.reviewUndo.pop();
  if (!previous) return;
  commit(undoWishlistDecision(state, previous.id, previous.status, lisbonTimestamp()), "Back in the deck");
}

function onClick(event) {
  if (event.target.closest(".ui-skip-link")) {
    // Keep the current hash so skipping never leaves the review deck.
    event.preventDefault();
    document.getElementById("app")?.focus();
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "sheet-back" && event.target !== button) return;
  const action = button.dataset.action;
  if (action === "view") {
    ui.view = button.dataset.view;
    ui.sheet = null;
    if (ui.view !== "review") setReviewHash(false);
    render();
    return;
  }
  if (action === "retry") {
    location.reload();
    return;
  }
  if (action === "open-review") {
    event.preventDefault();
    openReview();
    return;
  }
  if (action === "close-review") {
    event.preventDefault();
    closeReview();
    return;
  }
  if (action === "review-accept") {
    decideReview("accept");
    return;
  }
  if (action === "review-reject") {
    decideReview("reject");
    return;
  }
  if (action === "review-undo") {
    undoReview();
    return;
  }
  if (action === "occasion") {
    ui.occasion = button.dataset.occasion;
    ui.savedId = null;
    recompute();
    render();
    return;
  }
  if (action === "rank") {
    ui.index = Number(button.dataset.index);
    paintLook();
    return;
  }
  if (action === "temp-step") {
    const next = Math.min(38, Math.max(-5, Math.round(ui.weather.tempC) + Number(button.dataset.delta)));
    setWeather({ tempC: next }, true);
    return;
  }
  if (action === "rain") {
    setWeather({ rain: !ui.weather.rain }, true);
    return;
  }
  if (action === "use-live") {
    ui.weather.manual = false;
    ui.weather.source = "loading";
    localStorage.removeItem(WEATHER_KEY);
    paintLook();
    loadWeather();
    return;
  }
  if (action === "swap") {
    ui.swapSlot = button.dataset.slot;
    ui.sheet = "swap";
    render();
    return;
  }
  if (action === "pick-swap") {
    const look = activeLook();
    const piece = itemById(button.dataset.id);
    if (!look || !piece) return;
    const swapped = swapPiece(look, ui.swapSlot, piece, state.items, currentCtx());
    if (ui.savedId) {
      const saved = savedOutfit();
      const ids = swapped.itemIds;
      state = {
        ...state,
        outfits: state.outfits.map((outfit) => outfit.id === saved.id ? { ...outfit, itemIds: ids, updatedAt: lisbonTimestamp() } : outfit),
        updatedAt: lisbonTimestamp(),
      };
      persist();
      scheduleSync();
    } else {
      ui.suggestions[ui.index] = swapped;
    }
    ui.sheet = null;
    render();
    return;
  }
  if (action === "log") {
    const look = activeLook();
    if (look) logIds(look.itemIds, look.saved?.occasions?.[0] || ui.occasion);
    return;
  }
  if (action === "open-save") {
    if (!activeLook()) return;
    ui.sheet = "save";
    render();
    return;
  }
  if (action === "open-saved") {
    ui.sheet = "saved";
    render();
    return;
  }
  if (action === "show-saved") {
    ui.savedId = button.dataset.id;
    ui.sheet = null;
    ui.view = "today";
    render();
    return;
  }
  if (action === "clear-saved") {
    ui.savedId = null;
    render();
    return;
  }
  if (action === "log-saved") {
    const outfit = state.outfits.find((row) => row.id === button.dataset.id);
    if (!outfit) return;
    ui.sheet = null;
    logIds(outfit.itemIds, outfit.occasions?.[0] || "everyday");
    return;
  }
  if (action === "open-detail") {
    ui.detailId = button.dataset.id;
    ui.sheet = "detail";
    render();
    return;
  }
  if (action === "open-edit") {
    const item = itemById(button.dataset.id);
    if (item) openEdit(JSON.parse(JSON.stringify(item)));
    return;
  }
  if (action === "open-new") {
    openEdit(blankItem({ id: "draft", name: "", now: lisbonTimestamp() }, state.profile));
    return;
  }
  if (action === "favorite") {
    commit(toggleFavorite(state, button.dataset.id, lisbonTimestamp()));
    ui.sheet = "detail";
    ui.detailId = button.dataset.id;
    render();
    return;
  }
  if (action === "mark-owned") {
    commit(setStatus(state, button.dataset.id, "owned", lisbonTimestamp()), "Marked as owned");
    ui.sheet = "detail";
    ui.detailId = button.dataset.id;
    render();
    return;
  }
  if (action === "archive") {
    if (!confirm("Archive this piece? It stays in the wardrobe, but leaves the daily suggestions.")) return;
    commit(archiveItem(state, button.dataset.id, lisbonTimestamp()), "Archived");
    ui.sheet = null;
    render();
    return;
  }
  if (action === "filter") {
    ui.filters[button.dataset.key] = button.dataset.value;
    if (ui.sheet === "filters") render();
    else render();
    return;
  }
  if (action === "open-filters") {
    ui.sheet = "filters";
    render();
    return;
  }
  if (action === "open-sync") {
    ui.sheet = "sync";
    render();
    return;
  }
  if (action === "gh-load") {
    globalThis.GhSync.load("closet", applyRemote).then((message) => {
      ui.sheet = null;
      render();
      toast(message);
    }).catch((error) => { paintSyncStatus(); toast(syncError(error, "Couldn't load your closet from GitHub. Try again in a moment.")); });
    return;
  }
  if (action === "gh-save") {
    globalThis.GhSync.save("closet", () => state, applyRemote).then((message) => {
      render();
      toast(message);
    }).catch((error) => { paintSyncStatus(); toast(syncError(error, "Couldn't save your closet to GitHub. Try again in a moment.")); });
    return;
  }
  if (action === "clear-image") {
    ui.imageOverride = null;
    const form = document.getElementById("piece-form");
    if (form?.elements?.image) form.elements.image.value = "";
    const preview = document.getElementById("image-preview");
    if (preview) preview.innerHTML = "";
    return;
  }
  if (action === "close" || action === "sheet-back") {
    ui.sheet = null;
    render();
    return;
  }
  if (action === "rate") {
    commit(rateWear(state, button.dataset.id, Number(button.dataset.star), lisbonTimestamp()));
  }
}

function onInput(event) {
  if (event.target.id === "temp") {
    setWeather({ tempC: Number(event.target.value) }, true);
    return;
  }
  if (event.target.id === "search") {
    ui.filters.q = event.target.value;
    paintGrid();
  }
}

async function onChange(event) {
  if (event.target.name !== "file" || !event.target.files?.[0]) return;
  try {
    ui.imageOverride = await fileToThumb(event.target.files[0]);
    const form = event.target.form;
    if (form?.elements?.image) form.elements.image.value = "";
    const preview = document.getElementById("image-preview");
    if (preview && ui.editItem) preview.innerHTML = frameHtml({ ...ui.editItem, image: ui.imageOverride });
    toast("Thumbnail compressed");
  } catch (error) {
    toast(/too large/.test(error?.message || "") ? error.message : "Couldn't read that image. Try a JPEG or PNG.");
  }
}

function onSubmit(event) {
  if (event.target.id === "piece-form") {
    event.preventDefault();
    const piece = readPieceForm(event.target);
    if (!piece) {
      toast("Name the piece first.");
      return;
    }
    ui.detailId = piece.id;
    ui.sheet = "detail";
    ui.editItem = null;
    ui.imageOverride = undefined;
    commit(upsertItem(state, piece, lisbonTimestamp()), "Piece saved");
    return;
  }
  if (event.target.id === "outfit-form") {
    event.preventDefault();
    const look = activeLook();
    if (!look) return;
    const name = event.target.elements.name.value.trim() || "Saved look";
    const notes = event.target.elements.notes.value.trim();
    ui.sheet = "saved";
    commit(saveOutfit(state, {
      name,
      notes,
      itemIds: look.itemIds,
      occasions: look.saved?.occasions || [ui.occasion],
      now: lisbonTimestamp(),
    }), "Outfit saved");
  }
}

function restoreWeather() {
  try {
    const saved = JSON.parse(localStorage.getItem(WEATHER_KEY) || "null");
    if (saved && saved.manual && Number.isFinite(saved.tempC)) {
      ui.weather = { tempC: saved.tempC, rain: !!saved.rain, source: "manual", manual: true };
    }
  } catch {
    /* ignore broken override */
  }
}

function startQuietSync() {
  const pending = autoLoadCloset(localStorage, globalThis.GhSync, applyRemote);
  if (!pending || typeof pending.then !== "function") return;
  pending.catch((error) => {
    paintSyncStatus();
    toast(syncError(error, "Couldn't refresh from GitHub. Showing the copy in this browser."));
  });
}

async function boot() {
  let cached = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) cached = normalizeCloset(JSON.parse(raw));
  } catch {
    cached = null;
  }
  let seed = null;
  try {
    const response = await fetch(SEED_URL, { cache: "no-store" });
    if (response.ok) seed = await response.json();
  } catch {
    seed = null;
  }
  const merged = mergeSeedIntoCache(cached, seed);
  if (merged) {
    state = normalizeCloset(merged);
    if (seed) persist();
  } else {
    state = normalizeCloset({});
    ui.loadFailed = true;
  }
  restoreWeather();
  if (location.hash === "#review") {
    ui.view = "review";
    ui.filters.status = "wishlist";
  }
  recompute();
  render();
  if (!ui.weather.manual) loadWeather();
  startQuietSync();
}

function flushReviewRender() {
  if (!reviewRenderQueued) return;
  reviewRenderQueued = false;
  render();
}

function reviewCardFromEvent(event) {
  return event.target.closest?.(".review-card") || null;
}

function onReviewPointerDown(event) {
  if (ui.view !== "review" || ui.sheet) return;
  if (event.button != null && event.button !== 0) return;
  const card = reviewCardFromEvent(event);
  if (!card) return;
  if (event.target.closest("a, button, input, textarea, select, label")) return;
  reviewDrag = {
    id: card.dataset.id,
    card,
    x: event.clientX,
    y: event.clientY,
    dx: 0,
    dy: 0,
    mode: null,
    pointerId: event.pointerId,
  };
}

function onReviewPointerMove(event) {
  if (!reviewDrag) return;
  const dx = event.clientX - reviewDrag.x;
  const dy = event.clientY - reviewDrag.y;
  reviewDrag.dx = dx;
  reviewDrag.dy = dy;
  if (!reviewDrag.mode) {
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
    if (Math.abs(dx) > Math.abs(dy) * 1.1) reviewDrag.mode = "swipe";
    else {
      reviewDrag.mode = "scroll";
      return;
    }
    try {
      reviewDrag.card.setPointerCapture?.(reviewDrag.pointerId);
    } catch {
      /* keep tracking without capture */
    }
  }
  if (reviewDrag.mode !== "swipe") return;
  reviewDrag.card.classList.toggle("is-keep", dx > 0);
  reviewDrag.card.classList.toggle("is-drop", dx < 0);
  if (event.cancelable) event.preventDefault();
  const x = Math.max(-150, Math.min(150, dx));
  const rot = Math.max(-11, Math.min(11, x / 14));
  reviewDrag.card.style.transition = "none";
  reviewDrag.card.style.transform = `translate3d(${x}px,0,0) rotate(${rot}deg)`;
}

function onReviewPointerUp(commitSwipe) {
  if (!reviewDrag) return;
  const { id, card, dx, dy, mode } = reviewDrag;
  reviewDrag = null;
  if (card.isConnected) {
    card.classList.remove("is-keep", "is-drop");
    if (mode !== "swipe") card.style.transform = "";
  }
  const accept = commitSwipe && mode === "swipe" && dx > SWIPE_PX && Math.abs(dx) > Math.abs(dy);
  const reject = commitSwipe && mode === "swipe" && dx < -SWIPE_PX && Math.abs(dx) > Math.abs(dy);
  if (!accept && !reject) {
    if (card.isConnected && mode === "swipe") {
      card.style.transition = "transform 0.16s ease";
      card.style.transform = "";
    }
    flushReviewRender();
    return;
  }
  if (!card.isConnected || currentReviewItem()?.id !== id) {
    flushReviewRender();
    return;
  }
  decideReview(accept ? "accept" : "reject", id);
  flushReviewRender();
}

function onHashChange() {
  if (location.hash === "#review") {
    if (ui.view !== "review") openReview();
    return;
  }
  if (ui.view === "review") closeReview();
}

// Bottom tab bar on phones, inline tabs under the topbar on wider screens.
const wideNav = window.matchMedia("(min-width: 880px)");
function placeNav() {
  const nav = document.getElementById("main-nav");
  if (!nav) return;
  nav.classList.toggle("ui-tabs", wideNav.matches);
  nav.classList.toggle("ui-tabbar", !wideNav.matches);
}
placeNav();
wideNav.addEventListener("change", placeNav);

document.addEventListener("click", onClick);
document.addEventListener("input", onInput);
document.addEventListener("change", onChange);
document.addEventListener("submit", onSubmit);
document.addEventListener("pointerdown", onReviewPointerDown);
document.addEventListener("pointermove", onReviewPointerMove, { passive: false });
document.addEventListener("pointerup", () => onReviewPointerUp(true));
document.addEventListener("pointercancel", () => onReviewPointerUp(false));
window.addEventListener("hashchange", onHashChange);
document.addEventListener("keydown", (event) => {
  if (event.key === "Tab" && ui.sheet) {
    const sheet = document.querySelector(".sheet");
    const stops = sheet ? [...sheet.querySelectorAll("a[href], button:not(:disabled), input, select, textarea")] : [];
    const first = stops[0];
    const last = stops[stops.length - 1];
    const at = document.activeElement;
    if (first && event.shiftKey && (at === first || at === sheet || !sheet.contains(at))) {
      event.preventDefault();
      last.focus();
    } else if (first && !event.shiftKey && (at === last || !sheet.contains(at))) {
      event.preventDefault();
      first.focus();
    }
    return;
  }
  if (event.key === "Escape" && ui.sheet) {
    ui.sheet = null;
    render();
    return;
  }
  if (ui.view !== "review" || ui.sheet) return;
  if (event.target.closest?.("input, select, textarea")) return;
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    if (!event.repeat) decideReview("reject");
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    if (!event.repeat) decideReview("accept");
  } else if (event.key === "z" || event.key === "Z") {
    undoReview();
  }
});
document.addEventListener("dragstart", (event) => {
  if (event.target.closest?.(".review-card")) event.preventDefault();
});
window.addEventListener("error", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLImageElement) || !target.dataset.ph) return;
  target.hidden = true;
  const fallback = target.parentElement?.querySelector(".ph");
  if (fallback) fallback.hidden = false;
}, true);

render();
boot();
