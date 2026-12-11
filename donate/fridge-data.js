// The community fridges of Marrow Point, and the rules they all share.
//
// One copy of this data feeds the Open Fridge page and the read that other agent sites
// call through the action bridge, so a partner's answer and the page never disagree.

export const FRIDGES = [
  {
    id: "market-street",
    name: "Market Street Fridge",
    address: "12 Market Street, beside the bakery",
    hours: "Tue–Sat, 08:00–19:00",
    indoors: false,
    accepts: ["fresh produce", "bread", "sealed dairy", "cooked food in a dated container"],
    refuses: ["raw meat or fish", "alcohol", "food past its date", "open or unlabelled containers"],
    note: "The busiest fridge. Bring a bag: there are none on site.",
  },
  {
    id: "old-school",
    name: "Old School Fridge",
    address: "4 Chapel Lane, in the old school porch",
    hours: "Every day, 07:00–21:00",
    indoors: true,
    accepts: ["bread", "fresh produce", "sealed dry goods", "sealed dairy"],
    refuses: ["cooked food", "raw meat or fish", "alcohol", "food past its date"],
    note: "Under cover, so it is the one that works in bad weather.",
  },
  {
    id: "harbour-shelf",
    name: "Harbour Pantry Shelf",
    address: "1 Quay Road, inside the ferry waiting room",
    hours: "Mon, Wed, Fri, 10:00–16:00",
    indoors: true,
    accepts: ["shelf-stable goods", "unopened dairy", "bread"],
    refuses: ["chilled food", "cooked food", "alcohol", "food past its date"],
    note: "No refrigeration: only what keeps at room temperature.",
  },
];

export const RULES = [
  "Label cooked food with the date it was made, and keep it in a sealed container.",
  "Nothing past its date, nothing opened, nothing in a damaged pack.",
  "No raw meat, no fish and no alcohol at any fridge.",
  "Two kilograms per drop, so one visit does not empty the shelf for everyone.",
  "Volunteers check the fridges once a day; take back anything that is past its date.",
];

export const DROP_OFF_NOTE =
  "There is no booking and no pickup: drop food in during opening hours and take what you need. Nothing is delivered.";

/**
 * The facts this site can answer with, ready for the page and for a partner's assistant.
 *
 * @returns {object} The fridges, the rules and the drop-off note.
 */
export function fridgeInfo() {
  return {
    town: "Marrow Point",
    fridges: FRIDGES.map((fridge) => ({ ...fridge, accepts: [...fridge.accepts], refuses: [...fridge.refuses] })),
    rules: [...RULES],
    dropOff: DROP_OFF_NOTE,
    today: new Date().toISOString().slice(0, 10),
  };
}

/** A tiny element helper, so the markup below stays readable. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** An icon placeholder for Lucide. */
function icon(name, className) {
  const node = document.createElement("i");
  node.setAttribute("data-lucide", name);
  node.setAttribute("aria-hidden", "true");
  node.className = className;
  return node;
}

/**
 * One fridge as a card: where it is, when it is open, what it takes and what it refuses.
 *
 * @param {object} fridge - One entry of FRIDGES.
 * @returns {HTMLElement} The card.
 */
export function fridgeCard(fridge) {
  const card = el("li", "fridge card group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-lift");

  const top = el(
    "div",
    "relative flex h-24 items-center justify-between overflow-hidden bg-gradient-to-br from-sky-100 via-teal-50 to-brand-50 px-4",
  );
  const glow = el("div", "grid-lines absolute inset-0 opacity-40");
  const badge = el(
    "span",
    "relative chip bg-white/80 text-slate-600 ring-1 ring-inset ring-white/70 backdrop-blur",
  );
  badge.append(icon(fridge.indoors ? "home" : "sun", "h-3 w-3"));
  badge.append(document.createTextNode(fridge.indoors ? "indoors" : "outdoors"));
  const art = el("span", "relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-sky-600 shadow-soft ring-1 ring-sky-100");
  art.append(icon("refrigerator", "h-7 w-7"));
  top.append(glow, art, badge);

  const body = el("div", "flex flex-1 flex-col p-4");
  const name = el("h3", "text-sm font-semibold text-slate-900", fridge.name);

  const where = el("p", "mt-1 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500");
  where.append(icon("map-pin", "mt-0.5 h-3 w-3 shrink-0 text-slate-400"), document.createTextNode(fridge.address));
  const when = el("p", "mt-0.5 flex items-start gap-1.5 text-[11px] font-medium text-slate-700");
  when.append(icon("clock", "mt-0.5 h-3 w-3 shrink-0 text-sky-500"), document.createTextNode(fridge.hours));

  const takesLabel = el("p", "mt-3 text-[10px] font-semibold uppercase tracking-wide text-brand-700", "Takes");
  const takes = el("div", "mt-1 flex flex-wrap gap-1");
  for (const food of fridge.accepts) {
    takes.append(el("span", "chip bg-brand-50 text-brand-800", food));
  }

  const refusesLabel = el("p", "mt-2 text-[10px] font-semibold uppercase tracking-wide text-rose-600", "Cannot take");
  const refuses = el("p", "mt-0.5 text-[11px] leading-relaxed text-slate-500", fridge.refuses.join(" · "));

  const note = el("p", "mt-3 rounded-lg bg-slate-50 px-2 py-1.5 text-[11px] italic leading-relaxed text-slate-500", fridge.note);

  body.append(name, where, when, takesLabel, takes, refusesLabel, refuses, el("div", "flex-1"), note);
  card.append(top, body);
  return card;
}

/**
 * Draw the fridge list and the rules into the page.
 */
export function renderFridges() {
  const list = document.getElementById("fridge-list");
  if (!list) return;
  list.replaceChildren();
  for (const fridge of FRIDGES) {
    list.append(fridgeCard(fridge));
  }

  const ruleList = document.getElementById("rule-list");
  if (ruleList) {
    ruleList.replaceChildren();
    for (const rule of RULES) {
      const item = el("li", "flex items-start gap-2.5 px-5 py-2.5");
      const tick = el(
        "span",
        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700",
      );
      tick.append(icon("check", "h-3 w-3"));
      item.append(tick, el("span", "text-xs leading-relaxed text-slate-600", rule));
      ruleList.append(item);
    }
  }

  const dropOff = document.getElementById("drop-off-note");
  if (dropOff) dropOff.textContent = DROP_OFF_NOTE;

  if (typeof window !== "undefined" && window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons({ attrs: { "stroke-width": 2 } });
  }
}

if (typeof window !== "undefined") {
  renderFridges();
}
