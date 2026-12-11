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

/**
 * Draw the fridge list into the page.
 */
export function renderFridges() {
  const list = document.getElementById("fridge-list");
  if (!list) return;
  list.replaceChildren();
  for (const fridge of FRIDGES) {
    const card = document.createElement("li");
    card.className = "fridge";
    const name = document.createElement("h3");
    name.textContent = fridge.name;
    const where = document.createElement("p");
    where.className = "where";
    where.textContent = `${fridge.address} · ${fridge.hours}`;
    const takes = document.createElement("p");
    takes.innerHTML = "";
    const takesLabel = document.createElement("strong");
    takesLabel.textContent = "Takes: ";
    takes.append(takesLabel, document.createTextNode(fridge.accepts.join(", ") + "."));
    const refuses = document.createElement("p");
    refuses.className = "refuses";
    const refusesLabel = document.createElement("strong");
    refusesLabel.textContent = "Cannot take: ";
    refuses.append(refusesLabel, document.createTextNode(fridge.refuses.join(", ") + "."));
    const note = document.createElement("p");
    note.className = "note";
    note.textContent = fridge.note;
    card.append(name, where, takes, refuses, note);
    list.append(card);
  }
  const ruleList = document.getElementById("rule-list");
  if (ruleList) {
    ruleList.replaceChildren();
    for (const rule of RULES) {
      const item = document.createElement("li");
      item.textContent = rule;
      ruleList.append(item);
    }
  }
  const dropOff = document.getElementById("drop-off-note");
  if (dropOff) dropOff.textContent = DROP_OFF_NOTE;
}

if (typeof window !== "undefined") {
  renderFridges();
}
