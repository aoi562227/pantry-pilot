# Devpost submission copy — Open Agentic Web Challenge

Everything below is ready to paste into the Devpost submission form. Nothing here is submitted yet: the demo video and the final submit button are the entrant's to do.

## Basics

- **Project name:** Pantry Pilot
- **Tagline (one line):** A kitchen shelf that runs its own agent — and knows which community fridge will take what you cannot eat in time.
- **Category / theme:** Open agentic web (working website built on standard open web technologies)
- **Built with:** JavaScript (ES modules), HTML, Tailwind CSS 3 (compiled), Lucide, Chart.js, Fuse.js, canvas-confetti, the Worldwide Agentic Web MVP Profile 0.3, the nsdeploy browser runtime, Neuro SAN HOCON / JSON agent networks, JSON Schema, localStorage, Node.js 22 (tests and the stylesheet build only)
- **Code:** https://github.com/aoi562227/pantry-pilot
- **Live site:** https://aoi562227.github.io/pantry-pilot/
- **Partner site:** https://aoi562227.github.io/pantry-pilot/donate/

## Short description (for the card, ~200 characters)

Pantry Pilot is an open agentic website for the kitchen shelf: it watches what is about to turn, plans meals from what is already there, logs what goes to waste — and asks a second agent site, Open Fridge, before surplus food goes in the bin.

## What it does

Most food waste is not a cooking problem. It is a memory problem: the spinach in the drawer, the yogurt behind the milk, the bread that was fresh on Tuesday. Pantry Pilot is a small, complete website that keeps the whole kitchen — fridge, freezer, pantry, counter — in one list, sorts it by days left, and then does three things a list cannot:

1. **It answers about the real shelf.** "What's about to turn?" "What can I cook tonight without shopping?" "I used one bag of spinach." The assistant reads the visitor's actual pantry through a site action, so it can never invent an item, a date or a day.
2. **It plans around what is there.** A second agent, `recipe_scout`, matches the shelf against a recipe book through ingredient names (Spaghetti counts as pasta, Cheddar counts as cheese), and returns what can be cooked now, which recipes save food that is about to turn, and the shortest shopping that unlocks one more meal.
3. **It changes the shelf only when asked, and is honest about permanence.** Adding an item and using something up are reversible writes. Throwing food away is irreversible: it writes a waste log the page never edits, the browser shows a confirmation dialog naming the item, the amount, the eat-by date and the reason, and the action refuses a shelf that changed since it was read.

## Try it without a key

The first thing a visitor sees is not an empty chat and an API-key warning. It is a working interface: a searchable shelf with filter tabs, a D-day badge and one-tap *use* / *throw away* on every row, an expiry doughnut, storage bars, and six months of eaten-versus-wasted drawn from the shelf's own history. Every icon, chart and search is a vendored open-source library served from the site's own origin — no CDN, so it behaves the same wherever it is hosted.

Then **Live agent demo** runs three requests with no model key at all:

- *“What’s expiring soon & what can I cook?”* calls `get_pantry_state` and `find_recipes`, streaming each step with its arguments and its real result, then names the rows and the recipe the answer used.
- *“I bought 2 avocados and 1 oat milk”* calls `add_item` twice: rows appear, the KPI counters move, and all three charts redraw.
- *“Donate the surplus bread to Open Fridge”* asks for consent first, then reads the partner site's published manifest, network and fridge data — the cross-site half of the story, shown in public.

A judge can verify every claim on the page in under a minute without spending a token on a model. With a key in **⚙ AI model settings**, the runtime's own agent does the same work through the same five actions; the demo stays as a guided tour.

Then the part this challenge is really about: **when something will not be eaten in time, the assistant can ask a different website's agent.** Pantry Pilot's front agent can call the **Open Fridge** network — a separate agent site in the same bundle, with its own manifest, network and action bridge — to ask which community fridges in Marrow Point are open, what each one accepts and refuses, and how dropping food off works. The visitor sees a consent card that names Open Fridge and its host before a single byte is fetched. The partner's network runs in the visitor's own browser, on the visitor's own key, and returns only what its public page already shows.

## How it meets the technology requirement

The project is a working open agentic website in the sense of the MVP profile: it publishes a data-only network, runs it in a standard browser, and separates the agent graph from inference.

- **Published, portable network.** `agent-manifest.json` names the network `pantry_pilot`, its front agent `kitchen_concierge`, and the resolved definition `pantry_pilot.network.json`. `links.json`, `agent-mcp.json` and `.well-known/` are published with it. The source of truth is `pantry_pilot.hocon`, built with the reference `build_network.mjs` validator, which also checks the manifest against the network.
- **Two agents as data, not code.** `kitchen_concierge` (the visitor's shelf, all writes, the partner call) and `recipe_scout` (meal and shopping planning). Every instruction takes facts from tool results only.
- **Browser execution.** The reference nsdeploy runtime is copied unchanged into `runtime/` and booted by `site.js`. No agent code runs on a server; the host is a static file server.
- **Site actions.** Five actions (`get_pantry_state`, `find_recipes`, `add_item`, `consume_item`, `discard_item`) wrap the same page object the page's own buttons call. Each carries an effect (`read` / `write` / `irreversible`), a JSON Schema, and a description that tells the model when to call it. The irreversible one takes an `expectedVersion` and refuses a stale one.
- **Pluggable inference and BYOK.** The runtime's **⚙ AI model settings** let the visitor pick an OpenAI-compatible router, model and key; the key stays in this origin's storage and goes only to that router. The site funds no inference.
- **Interconnection with consent.** The partner network URL is declared in the front agent's `tools`, in `link_labels` for the consent card, and in `allowed_peers` under a closed peer policy. The partner publishes its own bridge which shares one read with `callerOrigins: ["*"]` — public page facts only.
- **Privacy by exception.** The site shares no page actions with other sites; there is no `bridge-actions.js` on the pantry side at all. Nothing about a visitor's pantry leaves the browser except to the router the visitor chose.

## How we built it

The site is HTML, CSS and ES modules with no framework. The stylesheet is compiled from Tailwind with the CLI and committed, and Lucide, Chart.js, Fuse.js and canvas-confetti are copied into `vendor/` by a script, so the published site is plain static files with no CDN and no request-time build. `script.js` holds one page object (`App.page`) with a state reader, a read-only check for the irreversible action, and one method per operation; the page's form and buttons call those methods, and `site-actions.js` wraps the very same methods for the agents. That single-source rule is what keeps the chat and the page from ever disagreeing, and it is what the tests check.

The network is written in HOCON and compiled to the published JSON with the reference compiler, which also runs the runtime's own validator and a set of checks for problems the runtime would accept but a judge should not have to find.

The partner site is a second, smaller agent site: a page of three community fridges, a six-hundred-line data module that feeds both the page and the bridge, and a network whose only tool is the bridge's public read.

## Challenges

- **Making the assistant honest about time.** The model has no clock, so the read action returns today's date twice — as `YYYY-MM-DD` and with its weekday — plus a days-left and a human status for every item. "It expires Friday" becomes a date the model can pass back, and the site refuses a date that has already passed.
- **Making an irreversible action safe in a static bundle.** The waste log cannot be undone, so it carries a version, a read-only check that the dialog uses before it opens, and a dialog whose details are produced by the site's own check rather than by the model.
- **Keeping the network small.** Every agent gets every site tool and each model call pays for every tool description, so the actions were cut to five and the descriptions kept to what the model needs to choose and call them.

## What we learned

The interesting part of an agentic website is not the chat. It is deciding, action by action, what the agent may change, what it must confirm, and what it must never see — and then making the page and the agent share one implementation of those rules.

## What's next

- A small server so a household can share one shelf across devices, with the same actions behind an authenticated bridge.
- Notifications that only mention food the visitor can still save.
- More partner sites: a food bank that takes cooked food, a compost service, a neighbour-to-neighbour swap shelf.
- A publisher-funded router so a visitor can try the assistant without a key.

## Demo video (under 5 minutes — script)

Record at https://aoi562227.github.io/pantry-pilot/ with a screen recorder; speak over it in English (or add English subtitles).

| Time | On screen | Say |
| --- | --- | --- |
| 0:00–0:20 | The shelf, the KPI cards, search and filter tabs | "This is a normal kitchen: twelve things on the shelf, four about to turn. Everything here works before any model key is added." |
| 0:20–1:00 | Press **Live agent demo** → *What's expiring soon & what can I cook?*; the trace streams `get_pantry_state` and `find_recipes` | "No key, no server: the same five site actions the agent calls, step by step, with the real result. It names the rows and the recipe it used." |
| 1:00–1:20 | Press the second preset — two avocados and an oat milk | "Two writes. The rows appear, the counters move, and all three charts redraw from the same state." |
| 1:20–1:45 | Press the third preset → consent card → **Allow the call** | "A different agent site. It asks me first, then reads Open Fridge's published network and fridge list." |
| 1:45–2:05 | Open **⚙ AI model settings**, choose router and model, paste key | "For free-form questions I bring my own key. The assistant runs in my browser, on the model I choose; the site pays for nothing and never sees the key." |
| 2:05–2:35 | Ask: "What's about to turn in my kitchen?" | "It reads the shelf through a site action — the same data the page shows — so it can't invent an item or a date." |
| 2:35–3:05 | Ask: "What can I cook tonight without going shopping?" | "A second agent, recipe_scout, matches the shelf against a recipe book. Three recipes work right now, and this one uses up the spinach." |
| 3:05–3:30 | Ask: "I brought home two boxes of mushrooms, eat by Sunday." | "A write: the item appears on the page in the same second." |
| 3:30–3:50 | Ask: "I used one of the yogurts." | "Another write, and the shelf goes down." |
| 3:50–4:20 | Ask: "The bread has gone mouldy — throw it away." → confirmation dialog, read it, press **Throw it away** | "Throwing food away is irreversible: it writes the waste log. The site checks the call before the dialog opens, and the dialog shows the item, the amount, the date and the reason. Nothing is thrown away unless I press this." |
| 4:20–4:45 | Ask: "Where can I take the rest of the bread?" → consent card → **Allow** | "Before anything is fetched I get this card with the host and my request. The partner's agent runs here, on my key, and answers with its own page's facts." |
| 4:45–5:00 | Cut to https://aoi562227.github.io/pantry-pilot/donate/ and the GitHub repo | "Open Fridge is a real site next door. The network is a public JSON file, and thirty-eight tests plus a build check keep the manifest and the network in step." |

## Before you submit

1. ~~Enable GitHub Pages~~ **Done:** the site is live at https://aoi562227.github.io/pantry-pilot/ (from `main`, root) and the partner page at https://aoi562227.github.io/pantry-pilot/donate/. Both were opened from the public address on 11 December 2026: the shelf drew with its twelve starter items and four about to turn, the assistant panel loaded with its five website actions, the Open Fridge page drew its three fridges, and no resource failed.
2. **Record the demo video** from the live site, in English, and upload it to YouTube as public.
3. In Devpost, open the Open Agentic Web Challenge, join it, paste this copy, add the video link and the two URLs, and submit.
