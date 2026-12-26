# Pantry Pilot

[![Pantry Pilot — Cheotseon AI Debut Stage live votes and rank](https://cheotseon.com/api/expo/badge?slug=entry-mxpgckao-g15uy)](https://cheotseon.com/expo?booth=entry-mxpgckao-g15uy&utm_source=badge&utm_medium=embed)

> **Pantry Pilot is competing in 첫선 AI 등단전 (Cheotseon AI Debut Stage, Round 1)** — a free online exhibition where visitors try each entry and vote, no login needed. Voting runs until **31 January 2027 (KST)**; winners are 60% visitor votes and 40% host review. If it looks useful to you, [vote for Pantry Pilot on Cheotseon](https://cheotseon.com/expo?booth=entry-mxpgckao-g15uy) — one vote per entry per day.

**An open agentic website for the kitchen shelf — and a second agent site next door that takes the food you cannot eat in time.**

Pantry Pilot keeps the fridge, the freezer, the pantry and the counter in one list, watches what is about to turn, shows what can be cooked from what is already there, and keeps a waste log you cannot quietly edit. An assistant answers questions about that shelf and changes it when you ask, in your own browser, on your own model key. When something will not be eaten in time, the assistant can ask the **Open Fridge** partner site which community fridges are open and what they accept, after you agree to the contact.

**Live site:** https://aoi562227.github.io/pantry-pilot/ · **Partner site (Open Fridge):** https://aoi562227.github.io/pantry-pilot/donate/

A visitor needs no key to see the whole thing work: **Live agent demo** runs three requests — what is expiring, adding two items, and a consent-gated cross-site read of the partner — through the same page methods the agent calls, and the shelf, the charts and the counters change as it runs.

Everything here follows the [Minimum Viable Specification for a Worldwide Agentic Web](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) (MVP Profile 0.3, 18 November 2026) and is built for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/).

---

## What is here

| Path | What it is |
| --- | --- |
| `index.html`, `script.js` | The site: smart shelf, expiry radar, add form, cook list, waste log, copilot and live demo. `script.js` exports `App.page`, the one page object the buttons and the agents both call. |
| `ui.js` | The interactive layer: fuzzy search and tabs (Fuse.js), the three charts (Chart.js), the live agent trace, the discard dialog, toasts and confetti. It reads `pantry:render` from `script.js`; it never keeps its own copy of the shelf. |
| `tailwind.css`, `src/tailwind.css`, `tailwind.config.cjs` | The compiled design system (compiled and committed, so Pages serves a plain static file) and its source. Rebuild with `npm run css`. |
| `vendor/` | Lucide, Chart.js, Fuse.js and canvas-confetti, served from this origin instead of a CDN (`npm run vendor`). |
| `styles.css`, `assistant.css` | The few rules Tailwind utilities cannot express (dialogs, motion) and the assistant panel's palette. |
| `site-actions.js` | The five site actions the agents can call (`website_*` tools). |
| `site.js` | Mounts the browser runtime, its chat and its **⚙ AI model settings** in the page, and shows the confirmation dialog before food is thrown away. |
| `pantry_pilot.hocon` | Source of truth for the agent network (2 agents). |
| `pantry_pilot.network.json` | The published, resolved, data-only network the browser loads. |
| `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/` | The public bundle: networks, front agent, LLM router, peer policy, exports. |
| `bridge/` | The action bridge other agent sites load (this site shares no page actions with other sites). |
| `donate/` | **Open Fridge**: the partner agent site — page, its own network (`open_fridge`), its own bridge that shares one public read. |
| `runtime/` | The reference nsdeploy browser runtime (Apache-2.0), copied unchanged. |
| `tests/` | 38 Node tests: page rules, action registry, published bundle, partner bundle, the runtime's own validation, the view helpers and the compiled assets, and a real DOM render of `index.html`. |
| `tools/` | The official `build_network.mjs` validator and `serve_site.mjs` (CORS for public files) from the agentify-website skill, plus `vendor_assets.mjs`, which copies the libraries into `vendor/`. |

## The interface

Tailwind CSS, Lucide icons, Chart.js, Fuse.js and canvas-confetti, all from the site's own
files: nothing is fetched from a CDN, so the page looks and behaves the same wherever it is
served. The shelf is a searchable, filterable list (All / Fridge / Freezer / Pantry / Counter
/ Expiring soon) with a D-day badge and one-tap *use* / *throw away* on every row; the radar
shows the expiry doughnut, the storage bars and six months of eaten-versus-wasted from the
shelf's own history.

**Live agent demo.** Three preset requests run without a model key. Each step in the trace
shows the action it called, the arguments and the result, and the page really changes:

| Request | Actions | What the visitor sees |
| --- | --- | --- |
| “What’s expiring soon & what can I cook?” | `get_pantry_state` → `find_recipes` | the rows past their date pulse, the recipe cards are named in the answer |
| “I bought 2 avocados and 1 oat milk” | `add_item` × 2 | new rows, higher counters, all three charts move |
| “Donate the surplus bread to Open Fridge” | `get_pantry_state` → partner `get_fridge_info` | a consent card first; on *Allow*, the partner manifest and network are fetched and its fridge data is read |

With a key in **⚙ AI model settings**, the runtime's own agent does the same work through the
same actions; the demo keeps working as a guided tour.

## Run it

No build step and no dependencies are needed to use the site (the stylesheet and the
libraries are committed):

```shell
cd pantry-pilot
python3 -m http.server 8080        # or: npm run serve
# open http://127.0.0.1:8080/
```

To try the linked pair the way two sites see each other, serve the partner on its own port with the server that sends the CORS headers:

```shell
npm run serve            # this site on http://127.0.0.1:8080
npm run serve:partner    # Open Fridge on http://127.0.0.1:8081
node tools/build_network.mjs donate/open_fridge.hocon --manifest donate/agent-manifest.json --check
```

Then open **⚙ AI model settings** in the chat, paste any OpenAI-compatible router, model and key (or connect with OpenRouter), and try a sample question. The key stays in the browser and is sent only to the router you choose.

> The partner tool in the published network points at `https://aoi562227.github.io/pantry-pilot/donate/open_fridge`, the address this bundle is published at. On a different host, change that URL in `pantry_pilot.hocon` (`tools` and `link_labels`) and `agent-manifest.json` (`allowed_peers`), then rebuild.

## The agent network

`pantry_pilot` · front agent `kitchen_concierge` · specialist `recipe_scout`

| Agent | Job | Why it is separate |
| --- | --- | --- |
| `kitchen_concierge` | Reads the shelf, adds, uses up, throws away, and asks the partner about surplus. Owns every write. | — |
| `recipe_scout` | Turns the shelf into cooking plans and a short shopping list: what can be made now, what is one or two items short, what each recipe saves from turning. | A separate multi-step workflow with its own rules; the front agent's instructions stay about the visitor's shelf. |

Every agent's instructions take facts only from tool results. No prices, dates or items are written into the prompts; the agents read the page through the same actions the page's own buttons use.

### Site actions

| Action | Effect | What it does |
| --- | --- | --- |
| `get_pantry_state` | read | Today's date, every item with its id, amount, place, days left and status, the use-it-soon list, the waste log, and the page's own facts (the partner page link, the storage tip, what the site cannot do). |
| `find_recipes` | read | Recipes that can be made now, and those one or two ingredients short, with the items each one saves from turning. Optional `maxMinutes`. |
| `add_item` | write | Puts one item on the shelf. Refuses a missing name, a bad amount or unit, and a date that has passed. |
| `consume_item` | write | Records what was eaten; the amount goes down and the item leaves the shelf at zero. |
| `discard_item` | **irreversible** | Writes the waste log, which the page never edits. The browser asks the visitor first, with the site's own read-only check deciding whether the dialog opens at all. It refuses a stale `expectedVersion`, so a visitor never confirms one shelf and throws away another. |

The page's own form and buttons call exactly these methods, so the assistant and the page can never disagree.

### The partner site

`open_fridge` · front agent `fridge_host` · at `donate/`

- Publishes its own manifest and network (`donate/agent-manifest.json`, `donate/open_fridge.network.json`).
- Its bridge shares **one read**, `get_fridge_info`, with any caller (`"*"`): the three fridges, their hours, what they accept and refuse, the rules and the drop-off note. That is exactly what the public page shows; nothing about a visitor or a donation is shared.
- The pantry's front agent calls it as `pantry_pilot_donate_open_fridge`, and the visitor sees a consent card naming **Open Fridge** and the host before anything is fetched. Declining gives an honest answer instead of a guess.

## The specification, point by point

| Requirement | Where |
| --- | --- |
| Public JSON describing the agent network and its capabilities | `agent-manifest.json`, `pantry_pilot.network.json`, `links.json` |
| A runtime that runs the network in the browser | `runtime/` (reference nsdeploy runtime), mounted by `site.js` |
| An interface to interact with the network | the **Ask Pantry Pilot** section |
| An interface to configure the LLM and keys | **⚙ AI model settings** in the runtime's chat panel — router, model, key, stored per origin, deletable |
| Agent graph as data, run in the browser | `script.js` + `site-actions.js`; no server-side agent code anywhere |
| Callable capabilities through site actions | the five `website_*` tools above |
| Consent before contacting another origin | the runtime's consent card, through `AssistantMount.consent` |
| Fail closed | the runtime refuses unknown origins (`allowed_peers`), stale versions, bad arguments and unavailable peers |
| Interconnection | the Open Fridge partner network, declared in `tools`, `link_labels` and `allowed_peers` |

## Tests

```shell
npm install          # jsdom and the build tools (the site itself needs neither)
npm test             # node --test "tests/*.test.mjs"
npm run check        # rebuild check for both networks (must print "up to date")
npm run css          # rebuild tailwind.css after changing markup
npm run vendor       # re-copy the vendored libraries after bumping them
```

What the 38 tests cover:

- the starter shelf, expiry maths (today, tomorrow, yesterday), and that the state reader copies its data;
- every refusal of `add_item`, `consume_item` and `discard_item` — and that a refusal changes nothing;
- the waste log and the stale `expectedVersion` on both sides;
- recipe matching through ingredient names (`Spaghetti` → pasta, `Cheddar` → cheese) and the time limit;
- the action registry against the manifest: same names, same effects, local-only, every argument described, every required field real;
- that an action runs the page's own rules rather than a copy;
- the published network: two agents, a valid front man, the partner in `tools`, `link_labels` and `allowed_peers`, sample queries equal in HOCON and manifest;
- that the partner URL really points at the partner bundle in this repository;
- that the partner's bridge shares only its public read, with `callerOrigins: ["*"]`;
- the confirmation dialog's words for exactly the irreversible actions, and that a refusal from the site's own check opens no dialog;
- that every id `script.js` looks for exists in `index.html`, and that the page and assistant scripts are loaded as modules;
- no keys, tokens, absolute local paths or leftover `TODO:` in any published file;
- a **real render** of `index.html` in jsdom: 12 starter rows, the stats, 4 use-it-soon rows, 3 cookable recipes, then the form adding an item, a refused name, the "Threw away" button writing the waste log, and the "Used 1" button emptying the milk;
- the **runtime's own kernel and registry** (`runtime/kernel.js`, `runtime/actions.js`) loading both networks with no validation errors, accepting all five site actions and the partner's bridge read, and refusing a schema keyword the runtime does not allow;
- the view helpers: every item lands in exactly one expiry band, the storage counts match the starter shelf, six months of history come out oldest first, search needs every word, the tabs and the query narrow the same list;
- the demo calls only actions the site actually publishes (the partner's through `open_fridge`);
- the page loads its demo buttons, filter tabs and three canvases, loads no library from a CDN, and the compiled stylesheet and the vendored files are real.

Current result: **27 passing, 0 failing**, and `npm run check` reports both networks up to date.

## Privacy and security

- The shelf lives in `localStorage` on the visitor's own device. This host never sees it, and there is no account, no analytics and no third-party script.
- In BYOK mode the key is kept in this origin's storage and sent only to the router the visitor picked. It is never put in a URL, a manifest, a prompt, an action argument or a peer request.
- The published network, including its instructions, is public by design; nothing in it is secret.
- What the site cannot do is listed in its own read result, so the assistant says it plainly: no grocery order, no payment, no delivery, no reminders, no barcode or photo scanning, no sight of another visitor's pantry, no donation booking.

## Hosting

Any static host. For another agent site to read this bundle, send `Access-Control-Allow-Origin: *` on `agent-manifest.json`, `pantry_pilot.network.json`, `links.json`, `agent-mcp.json` and the two `.well-known` files (and the same under `donate/`). Do not send `X-Frame-Options` for `bridge/`. Serve `runtime/sandbox-worker.js` with `Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'`. `_headers` holds these rules for hosts that read it; **GitHub Pages already sends `Access-Control-Allow-Origin: *`** on every file, which is why the bundle is published there.

## Limits (known and deliberate)

- The shelf is per browser profile. Clearing site data resets it to the starter shelf. There is no account and no sync; a real kitchen would put this behind a small server.
- `write` actions run without a confirmation dialog (a runtime property of static bundles); only `discard_item` is irreversible and therefore confirmed. Anything that writes is shown in the chat and can be undone on the page, except the waste log.
- The partner call runs the partner's network in **this** browser, on this visitor's key, and costs more than the consent card's token estimate; each partner is called at most once per message.
- The recipe book is eight recipes; the fridges of Marrow Point are a fictional place with real opening hours. No live data feeds.
- Running the site needs a key the visitor supplies; there is no publisher-funded default router.

## Licence and attribution

- The site, its network and the Open Fridge partner site: MIT (see `LICENSE`).
- `runtime/` and `tools/`: the reference nsdeploy runtime and the agentify-website build and serve scripts from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web), Apache-2.0 (`LICENSE-runtime.txt`, `runtime/LICENSE.txt`), copied unchanged.
