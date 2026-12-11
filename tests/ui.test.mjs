// Tests for the interactive layer: the pure view helpers, the vendored libraries, and the
// markup the demo and the charts hang from.
//
// Run from the project folder:
//   node --test "tests/*.test.mjs"

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  bucketOf,
  expiryBuckets,
  placeCounts,
  monthlyActivity,
  summarize,
  matchesQuery,
  filterItems,
  FILTERS,
  BUCKETS,
  PLACES,
  DEMO_PRESETS,
} from "../ui.js";
import { starterState, daysBetween } from "../script.js";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const TODAY = "2026-12-11";
const read = (path) => readFileSync(join(ROOT, path), "utf8");

/** The starter shelf, described the way the page describes it. */
function described() {
  const state = starterState(TODAY);
  return state.items.map((item) => {
    const daysLeft = daysBetween(TODAY, item.expires);
    return {
      ...item,
      daysLeft,
      daysLabel: `${daysLeft} days`,
      status: daysLeft < 0 ? "expired" : daysLeft === 0 ? "today" : daysLeft <= 2 ? "soon" : "fresh",
    };
  });
}

test("the expiry bands cover every day and never overlap", () => {
  assert.equal(bucketOf(-4), "past");
  assert.equal(bucketOf(-1), "past");
  assert.equal(bucketOf(0), "today");
  assert.equal(bucketOf(1), "soon");
  assert.equal(bucketOf(2), "soon");
  assert.equal(bucketOf(3), "week");
  assert.equal(bucketOf(7), "week");
  assert.equal(bucketOf(8), "later");
  assert.equal(bucketOf(400), "later");
  const items = described();
  const counted = expiryBuckets(items).reduce((sum, bucket) => sum + bucket.value, 0);
  assert.equal(counted, items.length, "every item lands in exactly one band");
  const past = expiryBuckets(items).find((bucket) => bucket.key === "past");
  assert.equal(past.value, 1, "the starter shelf has one item past its date");
});

test("the storage counts match the starter shelf", () => {
  const counts = placeCounts(described());
  assert.deepEqual(
    counts.map((place) => [place.key, place.value]),
    [
      ["fridge", 6],
      ["freezer", 0],
      ["pantry", 4],
      ["counter", 2],
    ],
  );
});

test("six months of activity come out oldest first with this month last", () => {
  const history = [
    { on: "2026-07-02", kind: "used", name: "Rice", qty: 1, unit: "kg" },
    { on: "2026-07-09", kind: "wasted", name: "Bread", qty: 1, unit: "pack" },
    { on: "2026-11-30", kind: "used", name: "Milk", qty: 1, unit: "bottle" },
    { on: "2026-12-11", kind: "used", name: "Spinach", qty: 1, unit: "bag" },
    { on: "2026-12-11", kind: "added", name: "Oat milk", qty: 1, unit: "bottle" },
    { on: "2025-01-01", kind: "used", name: "Rice", qty: 1, unit: "kg" },
  ];
  const months = monthlyActivity(history, TODAY);
  assert.equal(months.length, 6);
  assert.deepEqual(
    months.map((month) => month.key),
    ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"],
  );
  assert.equal(months[0].used, 1);
  assert.equal(months[0].wasted, 1);
  assert.equal(months[5].used, 1, "an add is not an eaten item");
  assert.equal(months[5].wasted, 0);
});

test("search reads name, kind, place and date, and needs every word", () => {
  const items = described();
  assert.equal(matchesQuery(items[0], "spinach"), true);
  assert.equal(matchesQuery(items[0], "SPIN"), true);
  assert.equal(matchesQuery(items[0], "fridge spinach"), true);
  assert.equal(matchesQuery(items[0], "freezer"), false);
  assert.equal(matchesQuery(items[0], ""), true);
  assert.equal(matchesQuery(items[0], "spinach freezer"), false, "both words have to match");
});

test("the tabs and the query narrow the same list", () => {
  const items = described();
  assert.equal(filterItems(items, { filter: "all" }).length, items.length);
  assert.equal(filterItems(items, { filter: "fridge" }).length, 6);
  assert.equal(filterItems(items, { filter: "soon" }).length, 4, "past, today and two days or less");
  assert.deepEqual(
    filterItems(items, { filter: "all", query: "milk" }).map((item) => item.name),
    ["Milk"],
  );
  assert.equal(filterItems(items, { filter: "pantry", query: "milk" }).length, 0, "the tab still applies");
  assert.ok(FILTERS.some((filter) => filter.id === "soon"));
  assert.equal(BUCKETS.length, 5);
  assert.equal(PLACES.length, 4);
});

test("summarize counts what the panels show", () => {
  const summary = summarize(described());
  assert.equal(summary.total, 12);
  assert.equal(summary.expired, 1);
  assert.equal(summary.soon, 3);
  assert.equal(summary.fresh, 8);
});

test("the demo calls site actions the site actually publishes", () => {
  const manifest = JSON.parse(read("agent-manifest.json"));
  const peer = JSON.parse(read("donate/agent-manifest.json"));
  const own = new Set(manifest.actions.agentTools);
  const partner = new Set(peer.actions.agentTools);
  assert.equal(DEMO_PRESETS.length, 3);
  for (const preset of DEMO_PRESETS) {
    assert.ok(preset.id && preset.utterance && preset.tools.length, preset.id);
    for (const tool of preset.tools) {
      if (tool.startsWith("open_fridge.")) {
        assert.ok(partner.has(tool.split(".")[1]), `${tool} is a partner action`);
      } else {
        assert.ok(own.has(tool), `${tool} is one of this site's actions`);
      }
    }
  }
});

test("index.html carries the demo, the filters and the charts, and no CDN libraries", () => {
  const html = read("index.html");
  assert.ok(html.includes('href="tailwind.css"'), "the compiled stylesheet is served from this site");
  for (const preset of DEMO_PRESETS) {
    assert.ok(html.includes(`data-demo="${preset.id}"`), `a demo button for ${preset.id}`);
  }
  for (const filter of FILTERS) {
    assert.ok(html.includes(`data-filter="${filter.id}"`), `a tab for ${filter.id}`);
  }
  for (const id of ["chart-expiry", "chart-locations", "chart-waste", "demo-trace", "shelf-search", "partner-fridges"]) {
    assert.ok(html.includes(`id="${id}"`), `#${id} is in the page`);
  }
  for (const script of ["lucide.min.js", "chart.umd.js", "fuse.min.js", "confetti.browser.js"]) {
    assert.ok(html.includes(`vendor/${script}`), `the page loads vendor/${script}`);
  }
  assert.ok(!/cdn\.tailwindcss\.com|unpkg\.com|cdn\.jsdelivr\.net/.test(html), "no library comes from a CDN");
});

test("the vendored libraries and the compiled stylesheet are real files", () => {
  for (const file of [
    "vendor/lucide.min.js",
    "vendor/chart.umd.js",
    "vendor/fuse.min.js",
    "vendor/confetti.browser.js",
    "tailwind.css",
    "src/tailwind.css",
    "tailwind.config.cjs",
  ]) {
    assert.ok(existsSync(join(ROOT, file)), `${file} exists`);
    assert.ok(statSync(join(ROOT, file)).size > 1000, `${file} is not empty`);
  }
  const css = read("tailwind.css");
  for (const selector of [".card", ".btn-primary", ".item-expired", ".filter-tab", ".kpi"]) {
    assert.ok(css.includes(selector), `the compiled CSS has ${selector}`);
  }
  assert.ok(!css.includes("@tailwind"), "the stylesheet is compiled, not a source file");
});

test("the partner page is rebuilt in the same system", () => {
  const html = read("donate/index.html");
  assert.ok(html.includes("../tailwind.css"));
  assert.ok(html.includes("fridge-data.js") && html.includes("site.js"));
  assert.ok(html.includes('id="fridge-list"') && html.includes('id="rule-list"') && html.includes('id="drop-off-note"'));
  assert.ok(html.includes('data-ns-slot="settings"'));
  const data = read("donate/fridge-data.js");
  assert.ok(data.includes("export const FRIDGES") && data.includes("export function fridgeInfo"));
  assert.ok(data.includes("export function fridgeCard"), "one card renderer, shared by the page and tests");
});
