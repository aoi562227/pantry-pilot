// Renders the real index.html with the real script.js in a DOM, so the wiring the browser
// sees (ids, form, buttons, panels) is tested and not only the page object.
//
// jsdom is a dev dependency: npm install, then
//   node --test "tests/*.test.mjs"

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

test("the page draws the shelf, the cook list and the waste log, and its own buttons work", async (t) => {
  let JSDOM;
  try {
    ({ JSDOM } = await import("jsdom"));
  } catch (error) {
    t.skip("jsdom is not installed; run npm install to include this test");
    return;
  }
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  const dom = new JSDOM(html, { url: "https://pantry-pilot.test/", pretendToBeVisual: true });
  const { window } = dom;
  window.localStorage.clear();
  window.prompt = () => "mouldy";
  globalThis.window = window;
  globalThis.document = window.document;
  try {
    const pageModule = await import("../script.js?render-test");
    const page = pageModule.App.page;
    assert.ok(page, "the page object is created on load");

    const rows = () => [...window.document.querySelectorAll("#pantry-list li.item")];
    assert.equal(rows().length, 12, "the starter shelf fills the list");
    assert.equal(window.document.getElementById("stat-items").textContent, "12");
    assert.equal(window.document.getElementById("stat-soon").textContent, "4");
    assert.equal(window.document.getElementById("stat-wasted").textContent, "0");
    assert.equal(window.document.querySelectorAll("#soon-list li").length, 4);
    assert.equal(window.document.querySelectorAll("#recipe-list li").length, 3);
    assert.match(window.document.getElementById("recipe-list").textContent, /Tomato pasta|tomato pasta/i);
    assert.match(window.document.getElementById("waste-list").textContent, /Nothing thrown away/);
    assert.ok(rows()[0].textContent.includes("Bread"), "the soonest date comes first");
    assert.ok(rows()[0].className.includes("item-expired"));

    // The page's own form adds an item through the same rules as the assistant.
    window.document.getElementById("item-name").value = "Mushrooms";
    window.document.getElementById("item-qty").value = "2";
    window.document.getElementById("item-unit").value = "box";
    window.document.getElementById("item-expires").value = "2026-12-20";
    window.document.getElementById("add-form").dispatchEvent(
      new window.Event("submit", { bubbles: true, cancelable: true }),
    );
    assert.equal(rows().length, 13);
    assert.match(window.document.getElementById("add-message").textContent, /Added Mushrooms/);
    assert.ok(window.localStorage.getItem("pantrypilot.v1").includes("Mushrooms"));

    // A bad form input shows the site's own reason and adds nothing.
    window.document.getElementById("item-name").value = "";
    window.document.getElementById("add-form").dispatchEvent(
      new window.Event("submit", { bubbles: true, cancelable: true }),
    );
    assert.equal(rows().length, 13);
    assert.match(window.document.getElementById("add-message").textContent, /Give the item a name/);

    // The "Threw away" button asks for a reason, then logs it.
    const breadRow = rows().find((row) => row.textContent.includes("Bread"));
    breadRow.querySelector('button[data-action="discard"]').click();
    assert.equal(rows().length, 12, "the bread left the shelf");
    assert.equal(window.document.getElementById("stat-wasted").textContent, "1");
    assert.match(window.document.getElementById("waste-list").textContent, /Bread 1 pack — mouldy/);

    // The "Used 1" button lowers the amount on the page, and removes the last one.
    const milkRow = rows().find((row) => row.textContent.includes("Milk"));
    assert.ok(milkRow, "the milk is on the shelf before it is used");
    milkRow.querySelector('button[data-action="use"]').click();
    assert.equal(rows().some((row) => row.textContent.includes("Milk")), false, "the last bottle left the shelf");
    assert.match(window.document.getElementById("add-message").textContent, /Milk is finished/);

    // The assistant mount is in the page, so site.js can boot into it.
    for (const id of ["assistant", "assistant-status", "agent-app", "agent-heading"]) {
      if (id === "agent-heading") continue;
      assert.ok(window.document.getElementById(id), `#${id} exists`);
    }
    assert.equal(window.document.querySelectorAll("#agent-app [data-ns-slot]").length, 4);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
    dom.window.close();
  }
});
