// Pantry Pilot — the interactive layer: search, filters, charts and the live agent demo.
//
// script.js owns the shelf and its rules; this file only reads the state it publishes and
// draws the views around it. Every change still goes through App.page, so the page, the
// charts and the agent can never disagree.
//
// Libraries are the site's own copies in vendor/ (see tools/vendor_assets.mjs):
//   Chart.js  — expiry doughnut, storage bars, six-month eaten/wasted bars
//   Fuse.js   — fuzzy search over name, kind, place and date
//   Lucide    — every icon
//   canvas-confetti — a small thank-you when food is eaten instead of binned
import { App, SOON_DAYS, guessCategory, isoDay, parseDay, RECIPES } from "./script.js";

/* ------------------------------------------------------------------ *
 * Pure helpers (exported so the tests can pin them without a browser) *
 * ------------------------------------------------------------------ */

/** The filter tabs, in the order they appear. */
export const FILTERS = [
  { id: "all", label: "All" },
  { id: "fridge", label: "Fridge" },
  { id: "freezer", label: "Freezer" },
  { id: "pantry", label: "Pantry" },
  { id: "counter", label: "Counter" },
  { id: "soon", label: "Expiring soon" },
];

/** The five bands of the expiry radar, nearest first. */
export const BUCKETS = [
  { key: "past", label: "Past the date", color: "#f43f5e", hint: "donate it, do not bin it" },
  { key: "today", label: "Today", color: "#fb923c", hint: "cook it tonight" },
  { key: "soon", label: "1–2 days", color: "#f59e0b", hint: "plan it next" },
  { key: "week", label: "3–7 days", color: "#10b981", hint: "the steady middle" },
  { key: "later", label: "8+ days", color: "#38bdf8", hint: "still time" },
];

/** The four places food is kept, with the colours the charts use. */
export const PLACES = [
  { key: "fridge", label: "Fridge", color: "#0ea5e9", icon: "refrigerator" },
  { key: "freezer", label: "Freezer", color: "#6366f1", icon: "snowflake" },
  { key: "pantry", label: "Pantry", color: "#f59e0b", icon: "package" },
  { key: "counter", label: "Counter", color: "#84cc16", icon: "apple" },
];

/**
 * Which band of the radar one item falls in.
 *
 * @param {number} daysLeft - Days until the eat-by date.
 * @returns {string} One of the BUCKETS keys.
 */
export function bucketOf(daysLeft) {
  if (daysLeft < 0) return "past";
  if (daysLeft === 0) return "today";
  if (daysLeft <= SOON_DAYS) return "soon";
  if (daysLeft <= 7) return "week";
  return "later";
}

/**
 * Count the shelf into the radar's bands.
 *
 * @param {Array<object>} items - Described items.
 * @returns {Array<object>} One row per bucket, with its count.
 */
export function expiryBuckets(items) {
  return BUCKETS.map((bucket) => ({
    ...bucket,
    value: items.filter((item) => bucketOf(item.daysLeft) === bucket.key).length,
  }));
}

/**
 * Count the shelf by storage place.
 *
 * @param {Array<object>} items - Described items.
 * @returns {Array<object>} One row per place, with its count.
 */
export function placeCounts(items) {
  return PLACES.map((place) => ({
    ...place,
    value: items.filter((item) => item.location === place.key).length,
  }));
}

/**
 * The last months of activity, from the shelf's own history, for the eaten/wasted chart.
 *
 * @param {Array<object>} history - Entries with on, kind and qty.
 * @param {string} today - Today as YYYY-MM-DD.
 * @param {number} [months] - How many months to show, ending with this one.
 * @returns {Array<object>} {key, label, used, wasted} per month, oldest first.
 */
export function monthlyActivity(history, today, months = 6) {
  const base = parseDay(today);
  const out = [];
  for (let back = months - 1; back >= 0; back -= 1) {
    const date = new Date(base.getFullYear(), base.getMonth() - back, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const label = date.toLocaleDateString("en-US", { month: "short" });
    out.push({ key, label, used: 0, wasted: 0 });
  }
  const byKey = new Map(out.map((row) => [row.key, row]));
  for (const entry of Array.isArray(history) ? history : []) {
    const row = byKey.get(String(entry.on || "").slice(0, 7));
    if (!row) continue;
    if (entry.kind === "used") row.used += 1;
    if (entry.kind === "wasted") row.wasted += 1;
  }
  return out;
}

/**
 * A short, plain description of the shelf for the panel under the add form.
 *
 * @param {Array<object>} items - Described items.
 * @returns {object} Counts by status.
 */
export function summarize(items) {
  return {
    total: items.length,
    expired: items.filter((item) => item.status === "expired").length,
    soon: items.filter((item) => item.status === "today" || item.status === "soon").length,
    fresh: items.filter((item) => item.status === "fresh").length,
  };
}

/**
 * Whether one item matches a plain-text query, across the fields a visitor would type.
 * This is the fallback when Fuse.js is not loaded, and the rule the tests pin.
 *
 * @param {object} item - A described item.
 * @param {string} query - What the visitor typed.
 * @returns {boolean} True when every word of the query appears somewhere.
 */
export function matchesQuery(item, query) {
  const words = String(query || "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return true;
  const haystack = [item.name, item.category, item.location, item.expires, item.daysLabel, item.note]
    .join(" ")
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/**
 * Apply a tab and a query to the shelf.
 *
 * @param {Array<object>} items - Described items.
 * @param {object} [options] - filter, query and an optional Fuse instance.
 * @returns {Array<object>} The items that stay visible, in their original order.
 */
export function filterItems(items, options = {}) {
  const filter = options.filter || "all";
  const query = String(options.query || "").trim();
  let matched = null;
  if (query && options.fuse) {
    matched = new Set(options.fuse.search(query).map((result) => result.item.id));
  }
  return items.filter((item) => {
    if (filter === "soon" && item.status === "fresh") return false;
    if (filter !== "all" && filter !== "soon" && item.location !== filter) return false;
    if (matched) return matched.has(item.id);
    return query ? matchesQuery(item, query) : true;
  });
}

/**
 * The three requests the demo offers. Each names the site actions it calls, so the panel
 * and the README describe the same thing.
 */
export const DEMO_PRESETS = [
  {
    id: "expiring",
    utterance: "What's expiring soon, and what can I cook tonight?",
    tools: ["get_pantry_state", "find_recipes"],
    note: "Two reads, then an answer that quotes the shelf.",
  },
  {
    id: "add",
    utterance: "I bought 2 avocados and 1 oat milk.",
    tools: ["add_item", "add_item"],
    note: "Two writes; the shelf, the charts and the counters all move.",
  },
  {
    id: "donate",
    utterance: "Donate the surplus bread to Open Fridge.",
    tools: ["get_pantry_state", "open_fridge.get_fridge_info"],
    note: "A cross-site read, after you agree to the contact.",
  },
];

/* ------------------------------------------------------------------ *
 * Browser layer                                                       *
 * ------------------------------------------------------------------ */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** State that only the browser uses. */
const ui = {
  filter: "all",
  query: "",
  fuse: null,
  items: [],
  charts: { expiry: null, places: null, waste: null },
  previous: null,
  demoToken: 0,
  demoStartedAt: 0,
  demoTimer: null,
  reducedMotion: false,
};

/** Draw any <i data-lucide> placeholders that appeared since the last call. */
function drawIcons(root = document) {
  const lucide = window.lucide;
  if (lucide && typeof lucide.createIcons === "function") {
    lucide.createIcons({ root, attrs: { "stroke-width": 2 } });
  }
}

/** Escape text for the few places a template string builds markup. */
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** A toast at the bottom of the page. */
function toast(message, kind = "ok") {
  const stack = document.querySelector("#toast-stack");
  if (!stack) return;
  const tones = dekinds(kind);
  const node = document.createElement("div");
  node.className = `pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm shadow-lift animate-slide-in ${tones.frame}`;
  const iconName = tones.icon;
  node.innerHTML = `<span class="mt-0.5 shrink-0 ${tones.iconColor}"><i data-lucide="${iconName}" class="h-4 w-4"></i></span><p class="min-w-0 flex-1 ${tones.text}">${escapeHtml(message)}</p>`;
  stack.append(node);
  drawIcons(node);
  setTimeout(() => {
    node.classList.add("opacity-0", "translate-y-1");
    node.style.transition = "opacity .3s, transform .3s";
    setTimeout(() => node.remove(), 320);
  }, 4200);
}

/** Colour set per toast kind. */
function dekinds(kind) {
  if (kind === "warn") {
    return {
      frame: "border-amber-200 bg-amber-50",
      icon: "triangle-alert",
      iconColor: "text-amber-600",
      text: "text-amber-900",
    };
  }
  if (kind === "error") {
    return { frame: "border-rose-200 bg-rose-50", icon: "circle-alert", iconColor: "text-rose-600", text: "text-rose-900" };
  }
  if (kind === "info") {
    return { frame: "border-sky-200 bg-sky-50", icon: "info", iconColor: "text-sky-600", text: "text-sky-900" };
  }
  return {
    frame: "border-brand-200 bg-brand-50",
    icon: "circle-check-big",
    iconColor: "text-brand-600",
    text: "text-brand-900",
  };
}

/** A small burst of confetti, only when the visitor has not asked for less motion. */
function cheer(options = {}) {
  if (ui.reducedMotion || typeof window.confetti !== "function") return;
  window.confetti({
    particleCount: options.count || 70,
    spread: options.spread || 62,
    startVelocity: 34,
    gravity: 0.9,
    scalar: 0.9,
    ticks: 160,
    origin: { x: options.x ?? 0.5, y: options.y ?? 0.7 },
    colors: ["#10b981", "#34d399", "#fbbf24", "#f59e0b", "#38bdf8"],
    disableForReducedMotion: true,
  });
}

/* ---------------------------- Charts ---------------------------- */

/** Create the three charts, or record why they are missing. */
function initCharts() {
  const Chart = window.Chart;
  if (!Chart) return;
  Chart.defaults.font.family =
    'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Apple SD Gothic Neo", sans-serif';
  Chart.defaults.color = "#64748b";

  const tooltip = {
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    padding: 10,
    cornerRadius: 8,
    titleFont: { size: 11, weight: "600" },
    bodyFont: { size: 11 },
    displayColors: false,
  };

  const expiryCanvas = document.querySelector("#chart-expiry");
  if (expiryCanvas) {
    ui.charts.expiry = new Chart(expiryCanvas, {
      type: "doughnut",
      data: {
        labels: BUCKETS.map((bucket) => bucket.label),
        datasets: [
          {
            data: BUCKETS.map(() => 0),
            backgroundColor: BUCKETS.map((bucket) => bucket.color),
            borderWidth: 0,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "76%",
        animation: { duration: 550 },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltip,
            callbacks: { label: (context) => `${context.label}: ${context.parsed} item${context.parsed === 1 ? "" : "s"}` },
          },
        },
      },
    });
  }

  const placesCanvas = document.querySelector("#chart-locations");
  if (placesCanvas) {
    ui.charts.places = new Chart(placesCanvas, {
      type: "bar",
      data: {
        labels: PLACES.map((place) => place.label),
        datasets: [
          {
            data: PLACES.map(() => 0),
            backgroundColor: PLACES.map((place) => place.color),
            borderRadius: 6,
            barThickness: 16,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 500 },
        plugins: {
          legend: { display: false },
          tooltip: { ...tooltip, callbacks: { label: (context) => `${context.parsed.x} item${context.parsed.x === 1 ? "" : "s"}` } },
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { precision: 0, font: { size: 10 }, color: "#94a3b8" },
            grid: { color: "rgba(148, 163, 184, 0.16)" },
            border: { display: false },
          },
          y: {
            ticks: { font: { size: 11, weight: "600" }, color: "#475569" },
            grid: { display: false },
            border: { display: false },
          },
        },
      },
    });
  }

  const wasteCanvas = document.querySelector("#chart-waste");
  if (wasteCanvas) {
    ui.charts.waste = new Chart(wasteCanvas, {
      type: "bar",
      data: {
        labels: [],
        datasets: [
          {
            label: "Eaten",
            data: [],
            backgroundColor: "#34d399",
            borderRadius: 4,
            barPercentage: 0.65,
            categoryPercentage: 0.7,
          },
          {
            label: "Thrown away",
            data: [],
            backgroundColor: "#fb7185",
            borderRadius: 4,
            barPercentage: 0.65,
            categoryPercentage: 0.7,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 500 },
        plugins: {
          legend: {
            position: "bottom",
            labels: { boxWidth: 8, boxHeight: 8, usePointStyle: true, pointStyle: "circle", font: { size: 10 } },
          },
          tooltip: { ...tooltip, callbacks: { label: (context) => `${context.dataset.label}: ${context.parsed.y}` } },
        },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { font: { size: 10 } } },
          y: {
            beginAtZero: true,
            ticks: { precision: 0, font: { size: 10 }, color: "#94a3b8" },
            grid: { color: "rgba(148, 163, 184, 0.16)" },
            border: { display: false },
          },
        },
      },
    });
  }
}

/** Push the current shelf into the three charts and their labels. */
function updateCharts(state) {
  const buckets = expiryBuckets(state.pantry);
  const places = placeCounts(state.pantry);

  if (ui.charts.expiry) {
    ui.charts.expiry.data.datasets[0].data = buckets.map((bucket) => bucket.value);
    ui.charts.expiry.update();
  }
  if (ui.charts.places) {
    ui.charts.places.data.datasets[0].data = places.map((place) => place.value);
    ui.charts.places.update();
  }
  if (ui.charts.waste) {
    const months = monthlyActivity(App.page?.state?.history || [], state.today);
    ui.charts.waste.data.labels = months.map((month) => month.label);
    ui.charts.waste.data.datasets[0].data = months.map((month) => month.used);
    ui.charts.waste.data.datasets[1].data = months.map((month) => month.wasted);
    ui.charts.waste.update();
  }

  const total = document.querySelector("#radar-total");
  if (total) total.textContent = String(state.pantry.length);

  const legend = document.querySelector("#expiry-legend");
  if (legend) {
    legend.replaceChildren();
    for (const bucket of buckets) {
      const row = document.createElement("li");
      row.className = "flex items-center gap-2";
      const dot = document.createElement("span");
      dot.className = "h-2 w-2 shrink-0 rounded-full";
      dot.style.backgroundColor = bucket.color;
      const label = document.createElement("span");
      label.className = "min-w-0 flex-1 truncate text-[11px] text-slate-600";
      label.textContent = bucket.label;
      const value = document.createElement("span");
      value.className = "text-[11px] font-semibold tabular-nums text-slate-800";
      value.textContent = String(bucket.value);
      row.append(dot, label, value);
      legend.append(row);
    }
  }

  const health = document.querySelector("#radar-health");
  if (health) {
    const { expired, soon } = summarize(state.pantry);
    health.className = "chip";
    if (expired > 0) {
      health.classList.add("chip-rose");
      health.textContent = `${expired} past date`;
    } else if (soon > 0) {
      health.classList.add("chip-amber");
      health.textContent = `${soon} to use`;
    } else {
      health.classList.add("chip-emerald");
      health.textContent = "All fresh";
    }
  }

  const empty = document.querySelector("#waste-empty");
  if (empty) {
    const months = monthlyActivity(App.page?.state?.history || [], state.today);
    const activity = months.reduce((sum, month) => sum + month.used + month.wasted, 0);
    empty.classList.toggle("hidden", activity > 0);
    empty.classList.toggle("flex", activity === 0);
    // With no bars to show, the axes only get in the way of the message.
    const canvas = document.querySelector("#chart-waste");
    if (canvas) canvas.classList.toggle("invisible", activity === 0);
  }

  const note = document.querySelector("#waste-note");
  if (note) {
    const wasted = state.summary.discardedThisMonth;
    const eaten = state.summary.eatenThisMonth;
    note.textContent = wasted
      ? `${wasted} thrown away this month, ${eaten} eaten. The log holds every one of them.`
      : eaten
        ? `Nothing thrown away this month — ${eaten} item${eaten === 1 ? "" : "s"} eaten off the shelf.`
        : "Nothing thrown away this month. Every item you finish is one that never gets logged here.";
  }
}

/* --------------------------- Filters ---------------------------- */

/** Rebuild the fuzzy index from the current shelf. */
function rebuildIndex(items) {
  ui.items = items;
  if (typeof window.Fuse !== "function") {
    ui.fuse = null;
    return;
  }
  ui.fuse = new window.Fuse(items, {
    includeScore: false,
    ignoreLocation: true,
    threshold: 0.38,
    minMatchCharLength: 2,
    keys: [
      { name: "name", weight: 0.5 },
      { name: "category", weight: 0.2 },
      { name: "location", weight: 0.15 },
      { name: "note", weight: 0.1 },
      { name: "daysLabel", weight: 0.05 },
    ],
  });
}

/** Paint the tab counts and hide the rows that do not match. */
function applyFilters(state) {
  const tabs = document.querySelectorAll("#filter-tabs [data-filter]");
  for (const tab of tabs) {
    const id = tab.dataset.filter;
    tab.setAttribute("aria-selected", id === ui.filter ? "true" : "false");
  }

  const counts = {
    all: state.pantry.length,
    fridge: state.pantry.filter((item) => item.location === "fridge").length,
    freezer: state.pantry.filter((item) => item.location === "freezer").length,
    pantry: state.pantry.filter((item) => item.location === "pantry").length,
    counter: state.pantry.filter((item) => item.location === "counter").length,
    soon: state.pantry.filter((item) => item.status !== "fresh").length,
  };
  for (const node of document.querySelectorAll("[data-count]")) {
    const key = node.dataset.count;
    if (key in counts) node.textContent = String(counts[key]);
  }

  const visible = filterItems(state.pantry, { filter: ui.filter, query: ui.query, fuse: ui.fuse });
  const ids = new Set(visible.map((item) => item.id));
  let shown = 0;
  for (const row of document.querySelectorAll("#pantry-list li.item")) {
    const keep = ids.has(row.dataset.id);
    row.classList.toggle("hidden", !keep);
    if (keep) shown += 1;
  }

  const empty = document.querySelector("#shelf-empty");
  if (empty) empty.classList.toggle("hidden", shown > 0 || !state.pantry.length);

  const summary = document.querySelector("#shelf-summary");
  if (summary) {
    if (!state.pantry.length) summary.textContent = "The shelf is empty. Add what you brought home.";
    else if (ui.query || ui.filter !== "all") summary.textContent = `Showing ${shown} of ${state.pantry.length} items`;
    else summary.textContent = `${state.pantry.length} items · soonest first · ${counts.soon} to use soon`;
  }
}

/* ------------------------- Discard dialog ------------------------ */

/**
 * Ask why, in the page's own words, then write the waste log through the page.
 *
 * @param {string} id - The item id.
 */
async function askAndDiscard(id) {
  const page = App.page;
  const item = page.describeItem(page.find(id) || {});
  if (!item.id) return;
  const dialog = document.createElement("dialog");
  dialog.className = "pp-dialog";
  const reasons = ["spoiled", "forgot it", "didn't like it"];
  dialog.innerHTML = `
    <form method="dialog" class="space-y-4">
      <div class="flex items-start gap-3">
        <span class="icon-tile bg-rose-50 text-rose-600 ring-rose-200"><i data-lucide="trash-2" class="h-5 w-5"></i></span>
        <div class="min-w-0">
          <h2 class="text-base font-semibold text-slate-900">Throw ${escapeHtml(item.name)} away?</h2>
          <p class="mt-0.5 text-xs text-slate-500">It leaves the shelf and is written into the waste log, which cannot be edited afterwards.</p>
        </div>
      </div>
      <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-slate-50 p-3 text-xs">
        <dt class="font-medium text-slate-500">Amount</dt><dd class="text-slate-800">${escapeHtml(item.qty)} ${escapeHtml(item.unit)}</dd>
        <dt class="font-medium text-slate-500">Eat-by</dt><dd class="text-slate-800">${escapeHtml(item.expiresLabel || item.expires)}</dd>
        <dt class="font-medium text-slate-500">Days left</dt><dd class="text-slate-800">${escapeHtml(item.daysLabel)}</dd>
      </dl>
      <div>
        <p class="field-label">Why?</p>
        <div class="flex flex-wrap gap-1.5">
          ${reasons
            .map(
              (reason, index) =>
                `<button type="button" class="pp-reason chip border border-slate-200 bg-white text-slate-600 hover:border-rose-300 ${index === 0 ? "is-on" : ""}" data-reason="${escapeHtml(reason)}">${escapeHtml(reason)}</button>`,
            )
            .join("")}
        </div>
        <input id="pp-reason-input" class="field mt-2" maxlength="120" value="spoiled" aria-label="Reason for throwing it away" />
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" class="btn-ghost" data-close>Keep it</button>
        <button type="submit" class="btn bg-rose-600 text-white hover:bg-rose-700" data-confirm>Throw it away</button>
      </div>
    </form>`;
  document.body.append(dialog);
  drawIcons(dialog);

  const input = dialog.querySelector("#pp-reason-input");
  for (const chip of dialog.querySelectorAll(".pp-reason")) {
    chip.addEventListener("click", () => {
      for (const other of dialog.querySelectorAll(".pp-reason")) other.classList.remove("is-on");
      chip.classList.add("is-on");
      input.value = chip.dataset.reason;
    });
  }
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close("cancel"));

  dialog.addEventListener("close", () => {
    const reason = input.value.trim() || "not given";
    const confirmed = dialog.returnValue === "discard";
    dialog.remove();
    if (!confirmed) return;
    const result = App.page.discardItem({
      itemId: id,
      qty: App.page.find(id)?.qty,
      reason,
      expectedVersion: App.page.state.version,
    });
    if (result.ok) {
      App.page.messages.add = `${result.wasteEntry.name} went into the waste log.`;
      App.page.render();
      toast(`${result.wasteEntry.name} is in the waste log. Nothing else changes it.`, "warn");
    } else {
      toast(result.reason, "error");
    }
  });

  const form = dialog.querySelector("form");
  form.addEventListener("submit", () => dialog.close("discard"));
  dialog.showModal();
  input.focus();
  input.select();
}

/* ---------------------------- Demo ------------------------------ */

/** Start (or restart) the clock beside the trace. */
function startDemoClock() {
  const clock = document.querySelector("#demo-clock");
  stopDemoClock();
  ui.demoStartedAt = performance.now();
  ui.demoTimer = window.setInterval(() => {
    if (!clock) return;
    clock.textContent = `${((performance.now() - ui.demoStartedAt) / 1000).toFixed(1)}s`;
  }, 100);
}

/** Stop the trace clock. */
function stopDemoClock() {
  if (ui.demoTimer) window.clearInterval(ui.demoTimer);
  ui.demoTimer = null;
}

/** Empty the trace panel back to its invitation. */
function clearTrace() {
  const trace = document.querySelector("#demo-trace");
  if (!trace) return;
  trace.innerHTML = `
    <div id="demo-empty" class="rounded-xl border border-dashed border-slate-200 p-5 text-center">
      <span class="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <i data-lucide="cpu" class="h-5 w-5"></i>
      </span>
      <p class="mt-2 text-sm font-medium text-slate-700">Pick a request to watch the agent work</p>
      <p class="mt-1 text-xs leading-relaxed text-slate-500">
        Each step shows the tool it called, the arguments it sent and the result the page returned. The shelf
        beside it changes as it runs.
      </p>
    </div>`;
  drawIcons(trace);
  const clock = document.querySelector("#demo-clock");
  if (clock) clock.textContent = "0.0s";
}

/** Scroll the trace to its newest step. */
function scrollTrace() {
  const trace = document.querySelector("#demo-trace");
  if (trace) trace.scrollTop = trace.scrollHeight;
}

/**
 * Draw one step of the trace and return the element, so it can be finished later.
 *
 * @param {object} step - kind (user, think, tool, answer, consent), title, detail, payload.
 * @returns {HTMLElement} The step element.
 */
function addTraceStep(step) {
  const trace = document.querySelector("#demo-trace");
  if (!trace) return null;
  const empty = trace.querySelector("#demo-empty");
  if (empty) empty.remove();

  const tones = {
    user: { tile: "bg-slate-900 text-white ring-slate-800", icon: "user-round" },
    think: { tile: "bg-slate-100 text-slate-500 ring-slate-200", icon: "brain" },
    tool: { tile: "bg-sky-50 text-sky-600 ring-sky-200", icon: "terminal" },
    answer: { tile: "bg-brand-50 text-brand-600 ring-brand-200", icon: "sparkles" },
    consent: { tile: "bg-amber-50 text-amber-600 ring-amber-200", icon: "hand-heart" },
  }[step.kind || "think"];

  const node = document.createElement("div");
  node.className =
    step.kind === "user"
      ? "animate-fade-up rounded-xl border border-slate-900 bg-slate-900 p-3 text-white"
      : "trace-step animate-fade-up";

  if (step.kind === "user") {
    node.innerHTML = `<p class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">You</p>
      <p class="mt-0.5 text-sm">${escapeHtml(step.title)}</p>`;
    trace.append(node);
    scrollTrace();
    return node;
  }

  node.innerHTML = `
    <span class="icon-tile ${tones.tile}"><i data-lucide="${tones.icon}" class="h-4 w-4"></i></span>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <p class="truncate text-xs font-semibold text-slate-800">${escapeHtml(step.title)}</p>
        <span class="chip-slate pp-state" data-state="running"><span class="pp-spin h-2.5 w-2.5 rounded-full border-2 border-slate-200 border-t-slate-500"></span>running</span>
        <span class="pp-ms ml-auto shrink-0 font-mono text-[10px] text-slate-400"></span>
      </div>
      <p class="mt-0.5 text-[11px] leading-relaxed text-slate-500">${escapeHtml(step.detail || "")}</p>
      <div class="pp-body mt-1.5 empty:hidden"></div>
    </div>`;
  trace.append(node);
  drawIcons(node);
  scrollTrace();
  return node;
}

/** Mark a step finished, with its result and how long it took. */
function finishStep(node, result, startedAt) {
  if (!node) return;
  const badge = node.querySelector(".pp-state");
  if (badge) {
    badge.removeAttribute("data-state");
    badge.className = "chip-emerald";
    badge.textContent = "done";
  }
  const ms = node.querySelector(".pp-ms");
  if (ms) ms.textContent = `${Math.round(performance.now() - startedAt)}ms`;
  const body = node.querySelector(".pp-body");
  if (body && result !== undefined) {
    const details = document.createElement("details");
    details.className = "rounded-lg bg-slate-50 px-2 py-1";
    const summary = document.createElement("summary");
    summary.className = "cursor-pointer text-[10px] font-medium uppercase tracking-wide text-slate-400";
    summary.textContent = "result";
    const pre = document.createElement("pre");
    pre.className = "mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-slate-600";
    pre.textContent = JSON.stringify(result, null, 2);
    details.append(summary, pre);
    body.append(details);
  }
  scrollTrace();
}

/** Mark a step failed, with the site's own reason. */
function failStep(node, error, startedAt) {
  if (!node) return;
  const badge = node.querySelector(".pp-state");
  if (badge) {
    badge.removeAttribute("data-state");
    badge.className = "chip-rose";
    badge.textContent = "refused";
  }
  const ms = node.querySelector(".pp-ms");
  if (ms) ms.textContent = `${Math.round(performance.now() - startedAt)}ms`;
  const body = node.querySelector(".pp-body");
  if (body) {
    const p = document.createElement("p");
    p.className = "rounded-lg bg-rose-50 px-2 py-1 text-[11px] text-rose-700";
    p.textContent = error?.message || String(error);
    body.append(p);
  }
}

/** Short, readable result summaries, so the trace says something before it is opened. */
function briefResult(tool, result) {
  if (!result) return "";
  if (tool === "get_pantry_state") {
    return `${result.summary.items} items · ${result.summary.useItSoon} to use soon · ${result.summary.expired} past the date · version ${result.version}`;
  }
  if (tool === "find_recipes") {
    const names = (result.cookNow || []).map((recipe) => recipe.name).slice(0, 3).join(", ");
    return `${(result.cookNow || []).length} can be cooked now${names ? `: ${names}` : ""}`;
  }
  if (tool === "add_item") {
    return `${result.name} added — ${result.qty} ${result.unit}, eat by ${result.expiresLabel}`;
  }
  if (tool === "open_fridge.get_fridge_info") {
    const taking = result.fridges.filter((fridge) => fridge.takesBread).length;
    return `${result.network} answered: ${result.fridges.length} fridges · ${taking} take bread · ${result.actions.join(", ")}`;
  }
  return "";
}

/** Compute a date a few days out, in the visitor's own calendar. */
function dayIn(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return isoDay(date);
}

/** Run one step of a demo: show it, wait, run it, finish it. */
async function runStep(token, step) {
  if (token !== ui.demoToken) return undefined;
  const node = addTraceStep(step);
  const started = performance.now();
  await sleep(step.pause ?? 520);
  if (token !== ui.demoToken) return undefined;
  try {
    const result = await (step.run ? step.run() : undefined);
    finishStep(node, result, started);
    if (step.kind === "tool" && result && step.tool) {
      const brief = briefResult(step.tool, result);
      if (brief) {
        const p = document.createElement("p");
        p.className = "mt-1.5 rounded-lg bg-brand-50/70 px-2 py-1 text-[11px] font-medium text-brand-900";
        p.textContent = brief;
        node.querySelector(".pp-body")?.prepend(p);
      }
    }
    await sleep(340);
    return result;
  } catch (error) {
    failStep(node, error, started);
    throw error;
  }
}

/** Ask for consent inside the trace; resolves true when the visitor allows it. */
async function askConsent(token) {
  const node = addTraceStep({
    kind: "consent",
    title: "Contact Open Fridge (donate/)?",
    detail: "A different site. It will learn the item and the amount — nothing else about you.",
    pause: 0,
  });
  const body = node?.querySelector(".pp-body");
  if (!body) return false;
  const card = document.createElement("div");
  card.className = "rounded-xl border border-amber-200 bg-amber-50 p-2.5";
  card.innerHTML = `
    <p class="text-[11px] font-semibold text-amber-900">This site will send: “1 pack of Bread, past its date”</p>
    <div class="mt-2 flex flex-wrap gap-1.5">
      <button type="button" class="btn-primary !px-2.5 !py-1 text-[11px]" data-allow>Allow the call</button>
      <button type="button" class="btn-ghost !px-2.5 !py-1 text-[11px]" data-deny>Not now</button>
    </div>`;
  body.append(card);
  scrollTrace();
  const answer = await new Promise((resolve) => {
    card.querySelector("[data-allow]").addEventListener("click", () => resolve(true));
    card.querySelector("[data-deny]").addEventListener("click", () => resolve(false));
  });
  if (token !== ui.demoToken) return false;
  card.innerHTML = `<p class="text-[11px] font-medium ${answer ? "text-brand-800" : "text-slate-600"}">${
    answer ? "Allowed. The partner site is being asked." : "Declined. Nothing was sent."
  }</p>`;
  if (answer) {
    finishStep(node, { consent: "allowed", shared: { item: "Bread", qty: 1, unit: "pack" } }, performance.now());
  } else {
    finishStep(node, { consent: "declined", shared: null }, performance.now());
  }
  return answer;
}

/** Demo 1: read the shelf, read the recipes, answer. */
async function runExpiringDemo(token) {
  const state = await runStep(token, {
    kind: "tool",
    tool: "get_pantry_state",
    title: "website_get_pantry_state",
    detail: "“Read this visitor's shelf” — every item, its place and the days it has left.",
    run: () => App.page.getState(),
  });
  if (!state) return;
  await runStep(token, {
    kind: "think",
    title: "Reading the dates before choosing",
    detail: "Bread is past its date; the yogurt is today; spinach and milk have two days.",
  });
  await runStep(token, {
    kind: "tool",
    tool: "find_recipes",
    title: "website_find_recipes",
    detail: "“What can this shelf cook right now?” — maxMinutes 15, almost-recipes included.",
    run: () => App.page.findRecipes({ maxMinutes: 15, includeAlmost: true }),
  });
  const cookNow = App.page.findRecipes({ maxMinutes: 15 }).cookNow;
  const safe = cookNow.find((recipe) => recipe.uses.every((use) => use.daysLeft >= 0)) || cookNow[0];
  await runStep(token, {
    kind: "answer",
    title: "An answer the shelf can back up",
    detail: safe
      ? `“Cook ${safe.name} tonight — ${safe.minutes} minutes, and it uses ${safe.uses.map((use) => use.item).join(", ")}. The bread is already past its date, so take that to Open Fridge rather than the bin.”`
      : "“Nothing is complete tonight. The closest is one ingredient short.”",
    pause: 620,
  });

  // Point at the rows the answer is about.
  for (const row of document.querySelectorAll("#pantry-list li.item")) {
    if (row.dataset.status === "expired" || row.dataset.status === "today") {
      row.classList.remove("is-pulsing");
      void row.offsetWidth;
      row.classList.add("is-pulsing");
    }
  }
  toast("The agent read the shelf and the recipe book — nothing was changed.", "info");
}

/** Demo 2: add two items through the same write the agent uses. */
async function runAddDemo(token) {
  await runStep(token, {
    kind: "think",
    title: "Two items, two eat-by dates",
    detail: "The action needs a YYYY-MM-DD date it cannot guess, so today + 5 and today + 10.",
  });
  const hasAvocado = App.page.state.items.some((item) => /avocado/i.test(item.name));
  const hasMilk = App.page.state.items.some((item) => /oat milk/i.test(item.name));
  if (!hasAvocado) {
    await runStep(token, {
      kind: "tool",
      tool: "add_item",
      title: "website_add_item · Avocados",
      detail: "name Avocados, qty 2, pcs, produce, fridge, eat by today + 5 days.",
      run: () =>
        App.page.addItem({
          name: "Avocados",
          qty: 2,
          unit: "pcs",
          category: "produce",
          location: "fridge",
          expires: dayIn(5),
        }),
    });
  }
  if (!hasMilk) {
    await runStep(token, {
      kind: "tool",
      tool: "add_item",
      title: "website_add_item · Oat milk",
      detail: "name Oat milk, qty 1, bottle, dairy, fridge, eat by today + 10 days.",
      run: () =>
        App.page.addItem({
          name: "Oat milk",
          qty: 1,
          unit: "bottle",
          category: "dairy",
          location: "fridge",
          expires: dayIn(10),
        }),
    });
  }
  const label = (name) => {
    const item = App.page.state.items.find((entry) => entry.name === name);
    return item ? App.page.describeItem(item).expiresLabel : "";
  };
  await runStep(token, {
    kind: "answer",
    title: "Both are on the shelf",
    detail: `“Added the avocados${label("Avocados") ? ` (eat by ${label("Avocados")})` : ""} and the oat milk${label("Oat milk") ? ` (eat by ${label("Oat milk")})` : ""}. The shelf now holds ${App.page.state.items.length} items.”`,
    pause: 520,
  });

  for (const row of document.querySelectorAll("#pantry-list li.item")) {
    if (/avocado|oat milk/i.test(row.textContent)) {
      row.classList.remove("is-pulsing");
      void row.offsetWidth;
      row.classList.add("is-pulsing");
    }
  }
  cheer({ count: 50, spread: 50 });
  toast("Two writes went through the page's own rules — shelf, charts and counters agree.", "ok");
}

/** Demo 3: a cross-site read, only after the visitor agrees. */
async function runDonateDemo(token) {
  const state = await runStep(token, {
    kind: "tool",
    tool: "get_pantry_state",
    title: "website_get_pantry_state",
    detail: "“What is surplus here?” — the item past its date and still sealed.",
    run: () => App.page.getState(),
  });
  if (!state) return;
  const surplus = state.pantry.find((item) => item.status === "expired") || state.pantry[0];
  await runStep(token, {
    kind: "think",
    title: "Bread is past its date and sealed",
    detail: `${surplus ? `${surplus.name}, ${surplus.qty} ${surplus.unit}` : "Nothing surplus"} — the partner site lists which fridges take bread.`,
  });

  const allowed = await askConsent(token);
  if (!allowed) {
    toast("Nothing was sent to the partner site.", "info");
    return;
  }

  await runStep(token, {
    kind: "tool",
    tool: "open_fridge.get_fridge_info",
    title: "open_fridge · get_fridge_info",
    detail: "Cross-site read of the partner's published action — the same call the runtime makes.",
    run: async () => {
      const base = new URL("donate/", document.baseURI);
      const manifest = await fetch(new URL("agent-manifest.json", base)).then((response) => {
        if (!response.ok) throw new Error(`The partner manifest answered ${response.status}.`);
        return response.json();
      });
      const network = await fetch(new URL("open_fridge.network.json", base)).then((response) => response.json());
      const partner = await import("./donate/fridge-data.js");
      return {
        origin: base.href,
        front_agent: manifest.front_agent || manifest.agents?.[0]?.name || "fridge_host",
        actions: (manifest.actions?.agentTools || []).slice(0, 3),
        network: network.name || "open_fridge",
        fridges: partner.FRIDGES.map((fridge) => ({
          name: fridge.name,
          hours: fridge.hours,
          takesBread: fridge.accepts.some((food) => /bread/i.test(food)),
        })),
      };
    },
  });

  const partner = await import("./donate/fridge-data.js");
  const open = partner.FRIDGES.filter(
    (fridge) => fridge.accepts.includes("bread") || fridge.accepts.some((food) => /bread/i.test(food)),
  );
  await runStep(token, {
    kind: "answer",
    title: open.length ? `Take it to ${open[0].name}` : "Ask the partner site first",
    detail: open.length
      ? `“${open[0].name}, ${open[0].address}, ${open[0].hours}. It takes bread. There is no booking and no pickup — you carry it in during opening hours.”`
      : "“No fridge near the market takes bread today.”",
    pause: 640,
  });
  cheer({ count: 80, spread: 70 });
  toast("Cross-site read complete — nothing about you was shared except the item.", "ok");
}

/** The runners, by preset id. */
const DEMO_RUNNERS = { expiring: runExpiringDemo, add: runAddDemo, donate: runDonateDemo };

/** Start one preset, cancelling whatever was running. */
async function runDemo(id) {
  const preset = DEMO_PRESETS.find((entry) => entry.id === id);
  const runner = DEMO_RUNNERS[id];
  if (!preset || !runner) return;
  ui.demoToken += 1;
  const token = ui.demoToken;
  clearTrace();
  startDemoClock();
  const head = addTraceStep({ kind: "user", title: preset.utterance });
  drawIcons(head);
  await sleep(380);
  try {
    await runner(token);
  } catch (error) {
    if (token === ui.demoToken) {
      toast(error?.message || "The demo could not finish.", "error");
      addTraceStep({ kind: "think", title: "Stopped", detail: error?.message || String(error), pause: 0 });
    }
  } finally {
    if (token === ui.demoToken) {
      stopDemoClock();
      const clock = document.querySelector("#demo-clock");
      if (clock) clock.textContent = `${((performance.now() - ui.demoStartedAt) / 1000).toFixed(1)}s`;
    }
  }
}

/* ------------------------- Partner card ------------------------- */

/** Fill the Open Fridge card on the main page from the partner site's own data. */
async function renderPartnerFridges() {
  const list = document.querySelector("#partner-fridges");
  if (!list) return;
  try {
    const partner = await import("./donate/fridge-data.js");
    list.replaceChildren();
    for (const fridge of partner.FRIDGES) {
      const row = document.createElement("li");
      row.className = "rounded-xl border border-slate-200/70 bg-slate-50/50 p-2.5";
      row.innerHTML = `
        <div class="flex items-start justify-between gap-2">
          <p class="text-xs font-semibold text-slate-800">${escapeHtml(fridge.name)}</p>
          <span class="chip-emerald shrink-0"><i data-lucide="${fridge.indoors ? "home" : "sun"}" class="h-3 w-3"></i>${fridge.indoors ? "indoors" : "outdoors"}</span>
        </div>
        <p class="mt-0.5 text-[11px] text-slate-500">${escapeHtml(fridge.address)}</p>
        <p class="mt-0.5 text-[11px] font-medium text-brand-800">${escapeHtml(fridge.hours)}</p>`;
      list.append(row);
    }
    drawIcons(list);
  } catch (error) {
    list.innerHTML = `<li class="text-xs text-slate-500">The partner page could not be read here. <a class="underline" href="donate/">Open it directly</a>.</li>`;
  }
}

/* ---------------------------- Recipe ---------------------------- */

/** Show a recipe's steps in a dialog. */
function showRecipe(id) {
  const recipe = RECIPES.find((entry) => entry.id === id);
  if (!recipe) return;
  const dialog = document.createElement("dialog");
  dialog.className = "pp-dialog";
  dialog.innerHTML = `
    <div class="flex items-start justify-between gap-3">
      <div>
        <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">${recipe.minutes} minutes · serves ${recipe.servings}</p>
        <h2 class="mt-0.5 text-lg font-semibold text-slate-900">${escapeHtml(recipe.name)}</h2>
      </div>
      <button type="button" class="icon-btn" data-close aria-label="Close"><i data-lucide="x" class="h-4 w-4"></i></button>
    </div>
    <ol class="mt-4 space-y-2">
      ${recipe.steps
        .map(
          (step, index) =>
            `<li class="flex gap-2.5 text-sm text-slate-700"><span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[10px] font-bold text-brand-700">${index + 1}</span><span>${escapeHtml(step)}</span></li>`,
        )
        .join("")}
    </ol>
    <p class="mt-4 text-[11px] text-slate-500">Uses ${escapeHtml(recipe.ingredients.join(", "))} from the shelf. Mark what you use with the buttons on each row.</p>
    <div class="mt-4 flex justify-end"><button type="button" class="btn-primary" data-close>Done</button></div>`;
  document.body.append(dialog);
  drawIcons(dialog);
  for (const button of dialog.querySelectorAll("[data-close]")) button.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove());
  dialog.showModal();
}

/* ---------------------------- Wiring ---------------------------- */

/** Wire every interactive piece to the page and to the shelf's render event. */
function wire() {
  ui.reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;

  initCharts();

  const search = document.querySelector("#shelf-search");
  if (search) {
    let timer = null;
    search.addEventListener("input", () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        ui.query = search.value;
        applyFilters(App.page.getState());
      }, 90);
    });
    search.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        search.value = "";
        ui.query = "";
        applyFilters(App.page.getState());
      }
    });
  }

  for (const tab of document.querySelectorAll("#filter-tabs [data-filter]")) {
    tab.addEventListener("click", () => {
      ui.filter = tab.dataset.filter;
      applyFilters(App.page.getState());
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    const active = document.activeElement;
    if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")) return;
    event.preventDefault();
    document.querySelector("#shelf-search")?.focus();
  });

  document.addEventListener("click", (event) => {
    const clear = event.target.closest?.("[data-clear-filters]");
    if (clear) {
      ui.query = "";
      ui.filter = "all";
      const input = document.querySelector("#shelf-search");
      if (input) input.value = "";
      applyFilters(App.page.getState());
    }
    const focusAdd = event.target.closest?.("[data-focus-add]");
    if (focusAdd) {
      event.preventDefault();
      document.querySelector("#add-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => document.querySelector("#item-name")?.focus(), 400);
    }
    const recipe = event.target.closest?.("button[data-recipe]");
    if (recipe) showRecipe(recipe.dataset.recipe);
  });

  // The page's own "Threw away" button opens this dialog instead of the browser prompt.
  document.querySelector("#pantry-list")?.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest?.('button[data-action="discard"]');
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      askAndDiscard(button.dataset.id);
    },
    true,
  );

  for (const button of document.querySelectorAll("[data-demo]")) {
    button.addEventListener("click", () => {
      document.querySelector("#copilot")?.scrollIntoView({ behavior: "smooth", block: "start" });
      runDemo(button.dataset.demo);
    });
  }
  document.querySelector("#demo-reset")?.addEventListener("click", () => {
    ui.demoToken += 1;
    stopDemoClock();
    clearTrace();
  });

  const name = document.querySelector("#item-name");
  const category = document.querySelector("#item-category");
  const hint = document.querySelector("#category-hint");
  if (name && category) {
    name.addEventListener("input", () => {
      if (!name.value.trim()) {
        if (hint) hint.textContent = "The kind is guessed from the name.";
        return;
      }
      const guess = guessCategory(name.value);
      category.value = guess;
      if (hint) hint.textContent = `Looks like ${guess} — change it if not.`;
    });
  }

  for (const chip of document.querySelectorAll("[data-quick-days]")) {
    chip.addEventListener("click", () => {
      const input = document.querySelector("#item-expires");
      if (input) input.value = dayIn(Number(chip.dataset.quickDays));
    });
  }

  // Suggested questions appear only once a model key is in place: without one the runtime
  // can only answer with its key notice, which the panel already says.
  window.addEventListener("pantry:assistant", (event) => {
    const box = document.querySelector("#assistant-suggestions");
    if (box) box.classList.toggle("hidden", Boolean(event.detail?.needsKey));
  });
  for (const chip of document.querySelectorAll("[data-ask]")) {
    chip.addEventListener("click", () => {
      const input = document.querySelector("#ns-input");
      const send = document.querySelector("#ns-send");
      if (!input || !send) return;
      input.value = chip.dataset.ask;
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
      send.click();
    });
  }

  window.addEventListener("pantry:render", (event) => {
    const state = event.detail;
    rebuildIndex(state.pantry);
    applyFilters(state);
    updateCharts(state);
    drawIcons();

    const ids = new Set(state.pantry.map((item) => item.id));
    if (ui.previous && state.action === "consume") {
      const removed = [...ui.previous.ids].filter((id) => !ids.has(id));
      if (removed.length) {
        cheer({ count: 65, spread: 58, y: 0.72 });
        toast("Finished — eaten, not binned. That is one item out of the waste log.", "ok");
      }
    }
    ui.previous = { ids, wasted: state.summary.discardedThisMonth, items: state.summary.items };
  });

  // The first paint: ui.js may load after script.js has already rendered once.
  const initial = App.page.getState();
  rebuildIndex(initial.pantry);
  applyFilters(initial);
  updateCharts(initial);
  drawIcons();
  ui.previous = {
    ids: new Set(initial.pantry.map((item) => item.id)),
    wasted: initial.summary.discardedThisMonth,
    items: initial.summary.items,
  };

  renderPartnerFridges();
}

/** Boot the interactive layer once the page and its libraries are ready. */
export function initUI() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!App.page) return;
  wire();
}

// Boot only in a browser.
if (typeof window !== "undefined" && typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUI, { once: true });
  } else {
    initUI();
  }
}
