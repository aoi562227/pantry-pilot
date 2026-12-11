// Checks the published network and site actions against the browser runtime itself:
// the runtime parses the network, validates it, and accepts every action's schema.
//
// This is the runtime that boots in the page (runtime/), so a network or a schema the
// runtime would refuse fails here, before a visitor sees it.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { ActionRegistry } from "../runtime/actions.js";
import { registerActions } from "../site-actions.js";
import { registerActions as registerBridge } from "../donate/bridge/bridge-actions.js";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const BASE = "http://localhost:8080";
const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

test("the runtime loads and validates the pantry network", () => {
  const config = readJson("pantry_pilot.network.json");
  const network = new AgentNetwork(config, "pantry_pilot");
  const validation = validateNetwork(network);
  assert.deepEqual(validation.errors, []);
  assert.equal(network.findFrontMan(), "kitchen_concierge");
});

test("the runtime loads and validates the partner network", () => {
  const config = readJson("donate/open_fridge.network.json");
  const network = new AgentNetwork(config, "open_fridge");
  const validation = validateNetwork(network);
  assert.deepEqual(validation.errors, []);
  assert.equal(network.findFrontMan(), "fridge_host");
});

test("the runtime's registry accepts every site action schema", () => {
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "pantry_pilot" };
  registerActions({ register: (definition) => registry.register(scope, definition) });
  const catalog = registry.catalog(scope);
  assert.equal(catalog.length, 5);
  const byName = Object.fromEntries(catalog.map((entry) => [entry.name, entry]));
  for (const name of ["get_pantry_state", "find_recipes", "add_item", "consume_item", "discard_item"]) {
    assert.ok(byName[name], `the runtime has ${name}`);
    assert.equal(byName[name].availability, "local-only");
    assert.ok(byName[name].ref.startsWith(`${BASE}/pantry_pilot#`));
  }
  assert.equal(byName.discard_item.effect, "irreversible");
  assert.equal(byName.get_pantry_state.effect, "read");
});

test("the runtime's registry accepts the partner bridge read for every caller", () => {
  const registry = new ActionRegistry();
  const scope = { base: "https://aoi562227.github.io/pantry-pilot/donate", network: "open_fridge" };
  registerBridge({ register: (definition) => registry.register(scope, definition) });
  const [entry] = registry.catalog(scope);
  assert.equal(entry.name, "get_fridge_info");
  assert.equal(entry.availability, "bridge");
  assert.deepEqual(registry.entries.get(entry.ref).callerOrigins, ["*"]);
});

test("the runtime refuses an action schema it would not accept", () => {
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "pantry_pilot" };
  assert.throws(() =>
    registry.register(scope, {
      name: "bad_action",
      description: "An action with a keyword the runtime does not allow.",
      effect: "read",
      inputSchema: { type: "object", properties: { x: { type: "string", pattern: "^a$" } }, additionalProperties: false },
      execute: () => ({}),
    }),
  );
  assert.throws(() =>
    registry.register(scope, {
      name: "not irreversible or write or read",
      description: "An action with no effect the runtime knows.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({}),
    }),
  );
});
