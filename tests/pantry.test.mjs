// Tests for Pantry Pilot: the page's rules, the actions it registers, and the published
// bundle that other agent sites read.
//
// Run from the project folder:
//   node --test "tests/*.test.mjs"

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  PantryPage,
  MemoryStore,
  App,
  starterState,
  daysBetween,
  expiryStatus,
  isoDay,
  ingredientNames,
  RECIPES,
} from "../script.js";
import { registerActions } from "../site-actions.js";
import { AssistantMount } from "../site.js";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const TODAY = "2026-12-11";
const at = (y, m, d) => new Date(y, m - 1, d, 12, 0, 0);
const fixed = () => at(2026, 12, 11);

const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
const manifest = readJson("agent-manifest.json");
const network = readJson("pantry_pilot.network.json");
const peerManifest = readJson("donate/agent-manifest.json");
const peerNetwork = readJson("donate/open_fridge.network.json");

/** A page on a fixed day, with its own empty storage. */
function pageWith(items) {
  const storage = new MemoryStore();
  const page = new PantryPage({ storage, now: fixed });
  if (items) {
    page.state = { version: 2, items, waste: [], createdAt: TODAY };
    page.save(page.state);
  }
  return page;
}

/** An item that is easy to reason about in a test. */
const item = (over) => ({
  id: "it-test",
  name: "Milk",
  qty: 2,
  unit: "bottle",
  category: "dairy",
  location: "fridge",
  expires: "2026-12-13",
  addedOn: TODAY,
  note: "",
  ...over,
});

test("a first visit gets a starter shelf with one item already past its date", () => {
  const page = pageWith();
  const state = page.getState();
  assert.equal(state.today, TODAY);
  assert.equal(state.summary.items, 12);
  assert.equal(state.summary.expired, 1);
  assert.ok(state.pantry.some((entry) => entry.name === "Bread" && entry.status === "expired"));
  assert.ok(state.pantry.some((entry) => entry.name === "Milk" && entry.status === "soon"));
  assert.equal(state.version, 1);
});

test("the state reader copies its data and sorts the soonest first", () => {
  const page = pageWith([item({ id: "a", name: "Rice", expires: "2027-06-01" }), item({ id: "b", name: "Milk", expires: "2026-12-12" })]);
  const state = page.getState();
  assert.deepEqual(state.pantry.map((entry) => entry.name), ["Milk", "Rice"]);
  state.pantry[0].name = "Changed";
  assert.equal(page.getState().pantry[0].name, "Milk");
  assert.equal(state.pageFacts.donationPage, "donate/");
});

test("expiry days and status treat today, tomorrow and yesterday apart", () => {
  assert.equal(daysBetween(TODAY, "2026-12-11"), 0);
  assert.equal(daysBetween(TODAY, "2026-12-12"), 1);
  assert.equal(daysBetween(TODAY, "2026-12-10"), -1);
  assert.equal(expiryStatus(0), "today");
  assert.equal(expiryStatus(1), "soon");
  assert.equal(expiryStatus(2), "soon");
  assert.equal(expiryStatus(3), "fresh");
  assert.equal(expiryStatus(-1), "expired");
  assert.equal(isoDay(at(2026, 12, 11)), TODAY);
});

test("add_item puts one item on the shelf, raises the version and keeps it", () => {
  const page = pageWith([]);
  const result = page.addItem({ name: "  Spinach ", qty: 2, unit: "bag", expires: "2026-12-14", location: "fridge" });
  assert.equal(result.ok, true);
  assert.equal(result.name, "Spinach", "the name is trimmed");
  assert.equal(result.qty, 2);
  assert.equal(result.version, 3);
  assert.equal(result.pantryCount, 1);
  assert.equal(page.state.items[0].category, "produce", "the category is guessed from the name");
  assert.equal(page.state.items[0].addedOn, TODAY);
  const stored = JSON.parse(page.storage.getItem("pantrypilot.v1"));
  assert.equal(stored.items.length, 1);
  assert.equal(stored.version, 3);
});

test("add_item refuses each bad field without changing anything", () => {
  const page = pageWith([item()]);
  const before = structuredClone(page.state);
  const cases = [
    [{ name: "   ", qty: 1, unit: "bag", expires: "2026-12-20" }, "name"],
    [{ name: "x".repeat(61), qty: 1, unit: "bag", expires: "2026-12-20" }, "name"],
    [{ name: "Rice", qty: 0, unit: "bag", expires: "2026-12-20" }, "qty"],
    [{ name: "Rice", qty: 1000, unit: "bag", expires: "2026-12-20" }, "qty"],
    [{ name: "Rice", qty: 1, unit: "crate", expires: "2026-12-20" }, "unit"],
    [{ name: "Rice", qty: 1, unit: "bag", category: "toys", expires: "2026-12-20" }, "category"],
    [{ name: "Rice", qty: 1, unit: "bag", location: "garage", expires: "2026-12-20" }, "location"],
    [{ name: "Rice", qty: 1, unit: "bag", expires: "20-12-2026" }, "expires"],
    [{ name: "Rice", qty: 1, unit: "bag", expires: "2026-02-30" }, "expires"],
    [{ name: "Rice", qty: 1, unit: "bag", expires: "2026-12-10" }, "expires"],
  ];
  for (const [input, field] of cases) {
    const result = page.addItem(input);
    assert.equal(result.ok, false, JSON.stringify(input));
    assert.equal(result.field, field, JSON.stringify(input));
    assert.ok(result.reason.length > 0);
  }
  assert.deepEqual(page.state, before, "no refusal changed the shelf");
});

test("consume_item lowers the amount, removes an empty item and refuses too much", () => {
  const page = pageWith([item({ id: "milk", qty: 2, unit: "bottle" }), item({ id: "rice", name: "Rice", qty: 1, unit: "kg" })]);
  const used = page.consumeItem({ itemId: "milk", qty: 1 });
  assert.equal(used.ok, true);
  assert.equal(used.leftQty, 1);
  assert.equal(used.removed, false);
  assert.equal(used.version, 3);

  const finished = page.consumeItem({ itemId: "milk", qty: 1 });
  assert.equal(finished.removed, true);
  assert.equal(page.state.items.length, 1);

  const tooMuch = page.consumeItem({ itemId: "rice", qty: 5 });
  assert.equal(tooMuch.ok, false);
  assert.equal(tooMuch.field, "qty");
  assert.equal(page.state.items[0].qty, 1);

  const unknown = page.consumeItem({ itemId: "ghost", qty: 1 });
  assert.equal(unknown.ok, false);
  assert.equal(unknown.field, "itemId");
  assert.equal(page.state.version, 4, "only the two successful calls bumped the version");
});

test("discard_item writes the waste log, removes the food and refuses a stale version", () => {
  const page = pageWith([item({ id: "milk", qty: 2, name: "Milk", expires: "2026-12-13" })]);
  const check = page.checkDiscard({ itemId: "milk", qty: 2, reason: "gone off" });
  assert.equal(check.ok, true);
  assert.equal(check.details.item, "Milk");
  assert.equal(check.details.amount, "2 bottle");
  assert.equal(page.state.version, 2, "the check changes nothing");

  const stale = page.discardItem({ itemId: "milk", qty: 2, reason: "gone off", expectedVersion: 1 });
  assert.equal(stale.ok, false);
  assert.equal(stale.field, "expectedVersion");
  assert.equal(page.state.items.length, 1, "nothing was thrown away");

  const newer = page.discardItem({ itemId: "milk", qty: 2, reason: "gone off", expectedVersion: 3 });
  assert.equal(newer.ok, false, "a version from the future is stale too");

  const missing = page.discardItem({ itemId: "milk", qty: 2, reason: "gone off" });
  assert.equal(missing.ok, false);
  assert.equal(missing.field, "expectedVersion");

  const done = page.discardItem({ itemId: "milk", qty: 2, reason: "gone off", expectedVersion: 2 });
  assert.equal(done.ok, true);
  assert.equal(done.wasteEntry.name, "Milk");
  assert.equal(done.wasteEntry.qty, 2);
  assert.equal(done.wasteEntry.reason, "gone off");
  assert.equal(done.wasteEntry.discardedOn, TODAY);
  assert.equal(done.removed, true);
  assert.equal(page.state.items.length, 0);
  assert.equal(page.state.waste.length, 1, "the waste log keeps the record");
  assert.equal(page.getState().summary.discardedThisMonth, 1);
});

test("discard_item refuses an amount the shelf does not have, and a long reason", () => {
  const page = pageWith([item({ id: "milk", qty: 1 })]);
  assert.equal(page.checkDiscard({ itemId: "milk", qty: 2 }).field, "qty");
  assert.equal(page.checkDiscard({ itemId: "milk", qty: 1, reason: "x".repeat(121) }).field, "reason");
  assert.equal(page.checkDiscard({ itemId: "ghost" }).field, "itemId");
  assert.equal(page.state.waste.length, 0);
});

test("find_recipes uses the shelf, its aliases and the time limit", () => {
  const page = pageWith([
    item({ id: "spag", name: "Spaghetti", qty: 1, unit: "box", expires: "2027-06-01" }),
    item({ id: "tom", name: "Tomatoes", qty: 3, unit: "pcs", expires: "2026-12-12" }),
    item({ id: "gar", name: "Garlic", qty: 1, unit: "bunch", expires: "2027-01-05" }),
    item({ id: "on", name: "Onion", qty: 2, unit: "pcs", expires: "2027-01-01" }),
    item({ id: "ched", name: "Cheddar", qty: 1, unit: "pack", expires: "2026-12-20" }),
  ]);
  const result = page.findRecipes({});
  assert.equal(result.ok, true);
  const pasta = result.cookNow.find((recipe) => recipe.id === "tomato-pasta");
  assert.ok(pasta, "Spaghetti and Cheddar satisfy pasta and cheese");
  assert.deepEqual(pasta.missing, []);
  assert.ok(pasta.usesSoon.includes("Tomatoes"), "the tomatoes are flagged as saved soon");
  assert.equal(result.maxMinutes, null);

  const quick = page.findRecipes({ maxMinutes: 5 });
  assert.deepEqual(quick.cookNow.map((recipe) => recipe.id), [], "no recipe takes five minutes or less with these items");
  const toast = page.findRecipes({ maxMinutes: 10, includeAlmost: false });
  assert.deepEqual(toast.almost, [], "includeAlmost false hides the short recipes");
});

test("every ingredient alias is a name a recipe actually uses", () => {
  const used = new Set(RECIPES.flatMap((recipe) => recipe.ingredients));
  for (const ingredient of used) {
    assert.ok(ingredientNames(ingredient).length > 0, ingredient);
  }
  assert.ok(ingredientNames("pasta").includes("spaghetti"));
});

test("the registered actions match the manifest, with the right effects", () => {
  const definitions = [];
  registerActions({ register: (definition) => definitions.push(definition) });
  const names = definitions.map((definition) => definition.name);
  assert.deepEqual(names.sort(), [...manifest.actions.agentTools].sort());

  const effects = Object.fromEntries(definitions.map((definition) => [definition.name, definition.effect]));
  assert.equal(effects.get_pantry_state, "read");
  assert.equal(effects.find_recipes, "read");
  assert.equal(effects.add_item, "write");
  assert.equal(effects.consume_item, "write");
  assert.equal(effects.discard_item, "irreversible");

  for (const definition of definitions) {
    assert.equal(definition.availability, undefined, "every action is local-only");
    assert.ok(definition.description.length > 40, `${definition.name} describes itself`);
    assert.equal(definition.inputSchema.type, "object");
    assert.equal(definition.inputSchema.additionalProperties, false);
    for (const [key, property] of Object.entries(definition.inputSchema.properties || {})) {
      assert.ok(property.description, `${definition.name}.${key} has a description`);
    }
    assert.equal(typeof definition.execute, "function");
    assert.ok((definition.inputSchema.required || []).every((key) => key in (definition.inputSchema.properties || {})));  }
  assert.match(
    definitions.find((definition) => definition.name === "discard_item").description,
    /website_get_pantry_state/,
    "the irreversible action says which read to call first",
  );
});

test("an action runs the page's own rules, not a copy of them", () => {
  const page = pageWith([item({ id: "milk", qty: 1 })]);
  const definitions = [];
  registerActions({ register: (definition) => definitions.push(definition) });
  const byName = Object.fromEntries(definitions.map((definition) => [definition.name, definition]));
  const previous = App.page;
  App.page = page;
  try {
    assert.equal(byName.get_pantry_state.execute().summary.items, 1);
    const refusal = byName.consume_item.execute({ itemId: "milk", qty: 4 });
    assert.equal(refusal.ok, false);
    assert.equal(refusal.field, "qty");
    const added = byName.add_item.execute({ name: "Bread", qty: 1, unit: "pack", expires: "2026-12-12" });
    assert.equal(added.ok, true);
    assert.equal(page.state.items.length, 2);
  } finally {
    App.page = previous;
  }
});

test("the published network has two agents, a valid front man and the partner declared", () => {
  const agents = network.tools.map((tool) => tool.name);
  assert.deepEqual(agents, ["kitchen_concierge", "recipe_scout"]);
  assert.equal(manifest.networks[0].front_man, "kitchen_concierge");
  assert.equal(manifest.networks[0].name, "pantry_pilot");

  const front = network.tools.find((tool) => tool.name === "kitchen_concierge");
  const partnerUrl = "https://aoi562227.github.io/pantry-pilot/donate/open_fridge";
  assert.ok(front.tools.includes("recipe_scout"), "the front agent can delegate to the specialist");
  assert.ok(front.tools.includes(partnerUrl), "the front agent can ask the partner");
  assert.ok(network.link_labels[partnerUrl], "the partner has a consent-card label");
  assert.ok(manifest.allowed_peers.includes("https://aoi562227.github.io"));
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.deepEqual(network.metadata.sample_queries, manifest.networks[0].sample_queries);
  for (const tool of network.tools) {
    assert.equal(tool.function.parameters.required[0], "request");
  }
  assert.ok(!front.instructions.includes("TODO"));
  assert.ok(front.instructions.includes("pantry_pilot_donate_open_fridge"), "the front agent is told when to ask the partner");
  assert.ok(front.instructions.includes("recipe_scout"), "the front agent is told when to delegate");
});

test("the partner URL points at the partner bundle in this repository", () => {
  const partnerUrl = "https://aoi562227.github.io/pantry-pilot/donate/open_fridge";
  const prefix = "https://aoi562227.github.io/pantry-pilot/";
  assert.ok(partnerUrl.startsWith(prefix));
  const localPath = partnerUrl.slice(prefix.length).split("/");
  assert.equal(localPath[0], "donate");
  const networkName = localPath[1];
  assert.equal(peerManifest.networks[0].name, networkName);
  assert.equal(peerNetwork.metadata.description.length > 0, true);
  assert.equal(peerNetwork.tools[0].name, peerManifest.networks[0].front_man);
});

test("the partner's bridge shares only its public read", async () => {
  const { registerActions: registerBridge } = await import("../donate/bridge/bridge-actions.js");
  const definitions = [];
  registerBridge({ register: (definition) => definitions.push(definition) });
  assert.deepEqual(definitions.map((definition) => definition.name), ["get_fridge_info"]);
  const [read] = definitions;
  assert.equal(read.effect, "read");
  assert.equal(read.availability, "bridge");
  assert.deepEqual(read.callerOrigins, ["*"], "the fridge page is public, so any site may read it");
  const info = read.execute();
  assert.equal(info.fridges.length, 3);
  assert.ok(info.fridges.every((fridge) => fridge.hours && fridge.accepts.length && fridge.refuses.length));
  assert.ok(info.rules.length >= 3);
  assert.ok(peerManifest.actions.agentTools.includes("get_fridge_info"));
});

test("the discard dialog has words for every irreversible action and no other", () => {
  const irreversible = [];
  registerActions({ register: (definition) => { if (definition.effect === "irreversible") irreversible.push(definition.name); } });
  assert.deepEqual(Object.keys(AssistantMount.DIALOGS).sort(), irreversible.sort());
  for (const dialog of Object.values(AssistantMount.DIALOGS)) {
    assert.ok(dialog.title && dialog.sentence && dialog.confirm && dialog.decline);
    assert.notEqual(dialog.confirm, dialog.decline);
  }
});

test("the dialog's details come from the page's own check, and a refusal opens no dialog", () => {
  const page = pageWith([item({ id: "milk", qty: 1, name: "Milk", expires: "2026-12-13" })]);
  const previous = App.page;
  App.page = page;
  try {
    const details = AssistantMount.reviewDetails("discard_item", { itemId: "milk", qty: 1, reason: "sour" });
    assert.equal(details.Item, "Milk");
    assert.equal(details.Amount, "1 bottle");
    assert.equal(details.Refusal, undefined);

    const refused = AssistantMount.reviewDetails("discard_item", { itemId: "milk", qty: 5 });
    assert.ok(refused.refusal, "the site's reason comes back, so no dialog opens");
    assert.equal(AssistantMount.reviewDetails("other_action", {}).refusal, undefined);
  } finally {
    App.page = previous;
  }
});

test("every element the page script looks for exists in the HTML it ships", () => {
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  const script = readFileSync(join(ROOT, "script.js"), "utf8");
  const ids = [...script.matchAll(/getElementById\("([^"]+)"\)/g)].map((match) => match[1]);
  assert.ok(ids.length > 8);
  for (const id of new Set(ids)) {
    assert.ok(html.includes(`id="${id}"`), `index.html has #${id}`);
  }
  for (const asset of ["styles.css", "assistant.css", "script.js", "site.js"]) {
    assert.ok(existsSync(join(ROOT, asset)), asset);
  }
  assert.ok(html.includes('type="module" src="script.js"'));
  assert.ok(html.includes('type="module" src="site.js"'));
  assert.ok(html.includes('id="agent-app"') && html.includes('id="assistant-status"'));
  assert.ok(html.includes('data-ns-slot="settings"'), "the visitor can set their own model and key");
});

test("the peer page loads its data and its own assistant", () => {
  const html = readFileSync(join(ROOT, "donate", "index.html"), "utf8");
  assert.ok(html.includes('src="fridge-data.js"'));
  assert.ok(html.includes('src="site.js"'));
  assert.ok(html.includes('id="fridge-list"'));
  assert.ok(html.includes('id="agent-app"'));
  const data = readFileSync(join(ROOT, "donate", "fridge-data.js"), "utf8");
  assert.ok(data.includes("export const FRIDGES"));
  assert.ok(data.includes("export function fridgeInfo"));
});

test("nothing published carries a key, a token or an absolute local path", () => {
  const files = [
    "agent-manifest.json",
    "pantry_pilot.network.json",
    "site-actions.js",
    "script.js",
    "site.js",
    "links.json",
    "index.html",
    "donate/agent-manifest.json",
    "donate/open_fridge.network.json",
    "donate/bridge/bridge-actions.js",
    "donate/fridge-data.js",
  ];
  const forbidden = [/sk-[A-Za-z0-9]{16,}/, /api[_-]?key\s*[:=]\s*["'][^"']+["']/i, /\/Users\//, /\/home\//, /C:\\\\/];
  for (const file of files) {
    const text = readFileSync(join(ROOT, file), "utf8");
    for (const pattern of forbidden) {
      assert.ok(!pattern.test(text), `${file} matches ${pattern}`);
    }
    assert.ok(!text.includes("TODO:"), `${file} has no leftover TODO`);
  }
});

test("the starter state is what a new visitor sees, and it is saved once", () => {
  const state = starterState(TODAY);
  assert.equal(state.items.length, 12);
  assert.equal(state.version, 1);
  assert.ok(state.items.every((entry) => entry.id && entry.name && entry.expires));
  const storage = new MemoryStore();
  const first = new PantryPage({ storage, now: fixed });
  const second = new PantryPage({ storage, now: fixed });
  assert.equal(first.state.createdAt, second.state.createdAt);
  assert.equal(second.state.version, 1, "a reload does not reset the shelf");
});

test("the sample shelf can be put back, and the waste log survives it", () => {
  const page = pageWith([item({ id: "milk", qty: 1 })]);
  const done = page.discardItem({ itemId: "milk", qty: 1, reason: "sour", expectedVersion: 2 });
  assert.equal(done.ok, true);
  const logged = page.state.waste.length;
  const result = page.resetSample();
  assert.equal(result.ok, true);
  assert.equal(result.count, 12, "the starter shelf is back");
  assert.equal(page.state.version, 1);
  assert.equal(page.state.waste.length, logged, "the log is never cleared by a reset");
  assert.equal(page.state.items.some((entry) => entry.name === "Milk"), true, "the sample milk is back on the shelf");
  assert.equal(page.lastAction, "reset", "the view can tell a reset from an eaten item");
});
