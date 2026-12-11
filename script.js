// Pantry Pilot — the page object behind the UI, the site actions and the tests.
//
// Everything the page shows or changes goes through App.page: the buttons, the forms and
// the assistant's website_* tools call the same methods, so one set of rules applies.
// Operations refuse bad input by returning {ok: false, reason, field} and change nothing.

export const CATEGORIES = [
  "produce",
  "dairy",
  "protein",
  "grain",
  "pantry",
  "bakery",
  "drinks",
  "leftovers",
];

export const UNITS = ["pcs", "bag", "box", "pack", "bottle", "can", "bunch", "kg", "g", "l", "ml"];

export const LOCATIONS = ["fridge", "freezer", "pantry", "counter"];

export const STORAGE_KEY = "pantrypilot.v1";

export const SOON_DAYS = 2;

// A small recipe book. Each ingredient is matched against the pantry by name, so
// "Spinach" on the shelf satisfies "spinach" in a recipe.
export const RECIPES = [
  {
    id: "spinach-eggs",
    name: "Spinach and egg skillet",
    minutes: 12,
    servings: 2,
    ingredients: ["spinach", "egg", "garlic", "butter"],
    steps: [
      "Wilt the spinach in a hot pan.",
      "Add the garlic and butter, then the eggs.",
      "Pull the pan off the heat while the eggs are still soft.",
    ],
  },
  {
    id: "tomato-pasta",
    name: "Pantry tomato pasta",
    minutes: 20,
    servings: 2,
    ingredients: ["pasta", "tomato", "garlic", "onion", "cheese"],
    steps: [
      "Boil the pasta in well-salted water.",
      "Soften the onion and garlic, then add the tomatoes.",
      "Fold the pasta through with a splash of its water and finish with cheese.",
    ],
  },
  {
    id: "rice-bowl",
    name: "Rice bowl with whatever is left",
    minutes: 15,
    servings: 1,
    ingredients: ["rice", "egg", "carrot", "tofu"],
    steps: [
      "Warm the rice.",
      "Pan-fry the tofu and carrot.",
      "Top with a fried egg and anything pickled in the fridge.",
    ],
  },
  {
    id: "yogurt-bowl",
    name: "Yogurt breakfast bowl",
    minutes: 4,
    servings: 1,
    ingredients: ["yogurt", "banana", "honey"],
    steps: ["Spoon the yogurt into a bowl.", "Slice the banana over it.", "Finish with honey."],
  },
  {
    id: "toast-cheese",
    name: "Cheese toast with tomato",
    minutes: 6,
    servings: 1,
    ingredients: ["bread", "cheese", "tomato", "butter"],
    steps: ["Butter the bread.", "Layer cheese and tomato.", "Toast until the cheese bubbles."],
  },
  {
    id: "potato-soup",
    name: "Potato and onion soup",
    minutes: 25,
    servings: 3,
    ingredients: ["potato", "onion", "milk", "butter"],
    steps: [
      "Soften the onion in butter.",
      "Add the potato and enough water to cover; simmer until tender.",
      "Blend, then loosen with milk and season.",
    ],
  },
  {
    id: "kimchi-fried-rice",
    name: "Kimchi fried rice",
    minutes: 14,
    servings: 2,
    ingredients: ["rice", "kimchi", "egg", "onion"],
    steps: [
      "Fry the onion and kimchi until the kimchi darkens.",
      "Add cold rice and press it into the pan.",
      "Top with a fried egg.",
    ],
  },
  {
    id: "mushroom-toast",
    name: "Buttered mushroom toast",
    minutes: 10,
    servings: 1,
    ingredients: ["mushroom", "bread", "butter", "garlic"],
    steps: ["Brown the mushrooms hard.", "Add garlic and butter.", "Pile onto thick toast."],
  },
];

const DAIRY = ["milk", "yogurt", "yoghurt", "cheese", "cheddar", "parmesan", "mozzarella", "feta", "gouda", "butter", "cream", "ricotta"];
const PROTEIN = ["egg", "tofu", "tempeh", "chicken", "beef", "pork", "fish", "tuna", "ham", "bacon", "sausage", "lentil", "bean"];
const GRAIN = ["rice", "pasta", "spaghetti", "macaroni", "penne", "noodle", "bread", "flour", "oat", "quinoa", "cereal", "tortilla"];
const DRINKS = ["juice", "water", "cola", "beer", "wine", "tea", "coffee"];

// A recipe ingredient is matched against the shelf by any of its names, so "Spaghetti"
// satisfies "pasta" and "Cheddar" satisfies "cheese".
export const INGREDIENT_ALIASES = {
  spinach: ["spinach", "kale", "chard", "rocket", "arugula"],
  egg: ["egg"],
  garlic: ["garlic"],
  butter: ["butter", "ghee", "margarine"],
  pasta: ["pasta", "spaghetti", "macaroni", "penne", "noodle"],
  tomato: ["tomato", "passata", "tomato sauce"],
  onion: ["onion", "shallot", "leek", "spring onion"],
  cheese: ["cheese", "cheddar", "parmesan", "mozzarella", "feta", "gouda"],
  rice: ["rice"],
  carrot: ["carrot"],
  tofu: ["tofu", "tempeh"],
  yogurt: ["yogurt", "yoghurt"],
  banana: ["banana"],
  honey: ["honey", "maple syrup"],
  bread: ["bread", "toast", "baguette", "sourdough"],
  potato: ["potato"],
  milk: ["milk", "cream"],
  kimchi: ["kimchi"],
  mushroom: ["mushroom", "shiitake", "oyster mushroom"],
};

/**
 * The names one recipe ingredient can go by.
 *
 * @param {string} ingredient - The ingredient as the recipe writes it.
 * @returns {string[]} Every name it can appear under on the shelf.
 */
export function ingredientNames(ingredient) {
  return INGREDIENT_ALIASES[ingredient] || [ingredient];
}

/**
 * Guess a category from an item name, so the page's own form can prefill it.
 *
 * @param {string} name - What the visitor typed.
 * @returns {string} One of CATEGORIES.
 */
export function guessCategory(name) {
  const lower = String(name || "").toLowerCase();
  if (DAIRY.some((word) => lower.includes(word))) return "dairy";
  if (PROTEIN.some((word) => lower.includes(word))) return "protein";
  if (GRAIN.some((word) => lower.includes(word))) return "grain";
  if (DRINKS.some((word) => lower.includes(word))) return "drinks";
  if (lower.includes("leftover")) return "leftovers";
  return "produce";
}

/**
 * Local calendar date as YYYY-MM-DD, without the UTC shift toISOString() would add.
 *
 * @param {Date} date - The moment to format.
 * @returns {string} The date in the visitor's own day.
 */
export function isoDay(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Read YYYY-MM-DD as a local midnight.
 *
 * @param {string} text - The date text.
 * @returns {Date|null} The date, or null when the text is not a real calendar day.
 */
export function parseDay(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || "").trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (isoDay(date) !== text.trim()) return null;
  return date;
}

/**
 * Whole days from one calendar day to another.
 *
 * @param {string} from - Start day, YYYY-MM-DD.
 * @param {string} to - End day, YYYY-MM-DD.
 * @returns {number} Days between them; negative when "to" is earlier.
 */
export function daysBetween(from, to) {
  const start = parseDay(from);
  const end = parseDay(to);
  if (!start || !end) return NaN;
  return Math.round((end - start) / 86400000);
}

/**
 * The words the page and the assistant both use for an expiry date.
 *
 * @param {number} daysLeft - Days until the date.
 * @returns {string} fresh, soon, today or expired.
 */
export function expiryStatus(daysLeft) {
  if (daysLeft < 0) return "expired";
  if (daysLeft === 0) return "today";
  if (daysLeft <= SOON_DAYS) return "soon";
  return "fresh";
}

/**
 * A short human label for a number of days.
 *
 * @param {number} days - Days left.
 * @returns {string} Such as "2 days left", "today" or "1 day past".
 */
export function daysLabel(days) {
  if (days === 0) return "today";
  if (days === 1) return "1 day left";
  if (days > 1) return `${days} days left`;
  if (days === -1) return "1 day past";
  return `${Math.abs(days)} days past`;
}

/** In-memory stand-in for localStorage, for Node tests and private windows. */
export class MemoryStore {
  constructor(seed = {}) {
    this.map = new Map(Object.entries(seed));
  }

  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }

  setItem(key, value) {
    this.map.set(key, String(value));
  }

  removeItem(key) {
    this.map.delete(key);
  }
}

/**
 * Build a starter pantry the first time a visitor arrives, so the page and the assistant
 * have something real to talk about. Every item is visible on the page and can be edited
 * or thrown away; nothing is hidden demo data.
 *
 * @param {string} today - Today's date, YYYY-MM-DD.
 * @returns {object} The stored state.
 */
export function starterState(today) {
  const offset = (days) => {
    const date = parseDay(today);
    date.setDate(date.getDate() + days);
    return isoDay(date);
  };
  const item = (name, qty, unit, days, location, note = "") => ({
    id: `it_${name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 8)}_${Math.abs(days)}`,
    name,
    qty,
    unit,
    category: guessCategory(name),
    location,
    expires: offset(days),
    addedOn: today,
    note,
  });
  return {
    version: 1,
    items: [
      item("Spinach", 1, "bag", 2, "fridge", "Bought at the market"),
      item("Milk", 1, "bottle", 1, "fridge"),
      item("Greek yogurt", 2, "pcs", 0, "fridge"),
      item("Eggs", 10, "pcs", 12, "fridge"),
      item("Tomatoes", 3, "pcs", 3, "counter"),
      item("Onion", 2, "pcs", 20, "pantry"),
      item("Garlic", 1, "bunch", 25, "pantry"),
      item("Rice", 1, "kg", 180, "pantry"),
      item("Spaghetti", 1, "box", 300, "pantry"),
      item("Cheddar", 1, "pack", 9, "fridge"),
      item("Butter", 1, "pack", 30, "fridge"),
      item("Bread", 1, "pack", -1, "counter", "Probably stale"),
    ],
    waste: [],
    history: [],
    createdAt: today,
  };
}

/**
 * An icon placeholder for Lucide to replace, with the classes the finished SVG keeps.
 *
 * @param {string} name - The Lucide icon name, such as "carrot".
 * @param {string} [className] - Size and colour classes.
 * @returns {HTMLElement} The placeholder element.
 */
function icon(name, className = "h-4 w-4") {
  const node = document.createElement("i");
  node.setAttribute("data-lucide", name);
  node.setAttribute("aria-hidden", "true");
  node.className = className;
  return node;
}

/**
 * The page: shelf, expiry radar, recipes and waste log, plus the operations behind them.
 */
export class PantryPage {
  /**
   * @param {object} [options] - Where to keep state and which clock to read.
   * @param {object} [options.storage] - A localStorage-like object.
   * @param {() => Date} [options.now] - Clock, so tests can fix the day.
   */
  constructor(options = {}) {
    this.storage = options.storage || (typeof window !== "undefined" ? window.localStorage : new MemoryStore());
    this.now = options.now || (() => new Date());
    this.state = this.load();
    this.messages = { add: "" };
    this.lastAction = null;
  }

  /** Icons by food kind, for the row and the list. */
  static CATEGORY_ICON = {
    produce: "carrot",
    dairy: "milk",
    protein: "egg-fried",
    grain: "wheat",
    pantry: "package",
    bakery: "croissant",
    drinks: "cup-soda",
    leftovers: "utensils-crossed",
  };

  /** Colours by storage place, so a row says where it lives before you read it. */
  static PLACE = {
    fridge: "bg-sky-50 text-sky-600 ring-sky-200",
    freezer: "bg-indigo-50 text-indigo-600 ring-indigo-200",
    pantry: "bg-amber-50 text-amber-700 ring-amber-200",
    counter: "bg-lime-50 text-lime-700 ring-lime-200",
  };

  /** The words the page uses for each place. */
  static PLACE_LABEL = { fridge: "Fridge", freezer: "Freezer", pantry: "Pantry", counter: "Counter" };

  /** The badge each expiry status wears. */
  static BADGE = { expired: "chip-rose", today: "chip-amber", soon: "chip-amber", fresh: "chip-emerald" };

  /** The dot colour each status uses in the radar list. */
  static DOT = { expired: "bg-rose-500", today: "bg-amber-500", soon: "bg-amber-400", fresh: "bg-emerald-500" };

  /**
   * A short date such as "Dec 18", for a row where the full date is too long.
   *
   * @param {string} day - YYYY-MM-DD.
   * @returns {string} The short label, or the input when it is not a date.
   */
  static shortDate(day) {
    const date = parseDay(day);
    if (!date) return day;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  /**
   * Today's date in the visitor's own day, worked out on every read so a page left open
   * past midnight still answers with the right day.
   *
   * @returns {string} YYYY-MM-DD.
   */
  today() {
    return isoDay(this.now());
  }

  /**
   * A date with its weekday, so the model never has to work out the day of the week.
   *
   * @param {string} day - YYYY-MM-DD.
   * @returns {string} Such as "Fri, Dec 11, 2026".
   */
  dayLabel(day) {
    const date = parseDay(day);
    if (!date) return day;
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  /**
   * Read the stored pantry, or seed a starter one on a first visit.
   *
   * @returns {object} The state.
   */
  load() {
    let raw = null;
    try {
      raw = this.storage.getItem(STORAGE_KEY);
    } catch (error) {
      raw = null;
    }
    if (!raw) {
      const seeded = starterState(this.today());
      this.save(seeded);
      return seeded;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items)) throw new Error("not a pantry");
      return {
        version: Number.isInteger(parsed.version) ? parsed.version : 1,
        items: parsed.items,
        waste: Array.isArray(parsed.waste) ? parsed.waste : [],
        history: Array.isArray(parsed.history) ? parsed.history : [],
        createdAt: parsed.createdAt || this.today(),
      };
    } catch (error) {
      const seeded = starterState(this.today());
      this.save(seeded);
      return seeded;
    }
  }

  /**
   * Write the state back.
   *
   * @param {object} state - The state to keep.
   */
  save(state) {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // A full or blocked storage must not break the page; the session still works.
      console.warn("Pantry Pilot could not save the pantry", error);
    }
  }

  /**
   * One item as the page and the assistant see it.
   *
   * @param {object} item - A stored item.
   * @returns {object} The item with its expiry worked out for today.
   */
  describeItem(item) {
    const daysLeft = daysBetween(this.today(), item.expires);
    return {
      id: item.id,
      name: item.name,
      qty: item.qty,
      unit: item.unit,
      category: item.category,
      location: item.location,
      addedOn: item.addedOn,
      expires: item.expires,
      expiresLabel: this.dayLabel(item.expires),
      daysLeft,
      daysLabel: daysLabel(daysLeft),
      status: expiryStatus(daysLeft),
      note: item.note || "",
    };
  }

  /**
   * The whole page as plain JSON: what is on the shelf, what is about to turn, what was
   * thrown away, and the facts that only the page's HTML holds. It copies everything, so
   * a caller cannot change the page by editing the result.
   *
   * @returns {object} The page state.
   */
  getState() {
    const today = this.today();
    const items = this.state.items.map((item) => this.describeItem(item));
    items.sort((left, right) => left.daysLeft - right.daysLeft || left.name.localeCompare(right.name));
    const soon = items.filter((item) => item.status === "soon" || item.status === "today" || item.status === "expired");
    const waste = this.state.waste.map((entry) => ({ ...entry }));
    const month = today.slice(0, 7);
    const wastedThisMonth = waste.filter((entry) => String(entry.discardedOn).startsWith(month));
    const history = Array.isArray(this.state.history) ? this.state.history : [];
    const weekAgo = parseDay(today);
    weekAgo.setDate(weekAgo.getDate() - 6);
    const addedThisWeek = history.filter((entry) => entry.kind === "added" && entry.on >= isoDay(weekAgo)).length;
    const eatenThisMonth = history.filter((entry) => entry.kind === "used" && String(entry.on).startsWith(month)).length;
    return {
      today,
      todayLabel: this.dayLabel(today),
      version: this.state.version,
      soonDays: SOON_DAYS,
      pantry: items,
      summary: {
        items: items.length,
        useItSoon: soon.length,
        expired: items.filter((item) => item.status === "expired").length,
        fresh: items.filter((item) => item.status === "fresh").length,
        addedThisWeek,
        eatenThisMonth,
        discardedThisMonth: wastedThisMonth.length,
      },
      wasteLog: waste.slice(-12).reverse(),
      pageFacts: this.pageFacts(),
    };
  }

  /**
   * Facts that live in the page's HTML: where the page points visitors, and what the site
   * does not do. The assistant has no other way to learn them.
   *
   * @returns {object} The facts.
   */
  pageFacts() {
    const link = typeof document !== "undefined" ? document.getElementById("donation-link") : null;
    const donationHref = link ? link.getAttribute("href") : "donate/";
    const tips = typeof document !== "undefined" ? document.getElementById("storage-tip") : null;
    return {
      donationPage: donationHref,
      donationNote:
        "Surplus that will not be eaten in time can go to the Open Fridge partner page, which lists community fridges, opening hours and what they accept.",
      storageTip: tips ? tips.textContent.trim() : "Keep leafy greens dry and wrapped; move ripe fruit away from vegetables.",
      cannot: [
        "order groceries, take payment or arrange a delivery",
        "book a donation slot or move food for the visitor: the partner page lists the fridges and the visitor takes it there",
        "send reminders, notifications or texts",
        "scan barcodes or read a photo of a receipt",
        "see anything in another visitor's pantry",
      ],
    };
  }

  /**
   * Find one stored item by id.
   *
   * @param {string} id - The item id.
   * @returns {object|undefined} The item.
   */
  find(id) {
    return this.state.items.find((item) => item.id === id);
  }

  /**
   * Build a new id that is not already used.
   *
   * @param {string} name - The item name, for a readable id.
   * @returns {string} The new id.
   */
  newId(name) {
    const base = String(name || "item").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 16) || "item";
    let candidate = `${base}-${Date.now().toString(36).slice(-4)}`;
    let counter = 1;
    while (this.state.items.some((item) => item.id === candidate)) {
      candidate = `${base}-${Date.now().toString(36).slice(-4)}-${counter}`;
      counter += 1;
    }
    return candidate;
  }

  /**
   * Check an add before changing anything, so the page's form and the assistant give the
   * same reason.
   *
   * @param {object} input - name, qty, unit, category, expires, location, note.
   * @returns {object} {ok: true, value} or {ok: false, reason, field}.
   */
  checkAdd(input = {}) {
    const name = String(input.name || "").replace(/\s+/g, " ").trim();
    if (!name) return { ok: false, reason: "Give the item a name.", field: "name" };
    if (name.length > 60) return { ok: false, reason: "Keep the name to 60 characters or fewer.", field: "name" };

    const qtyNumber = typeof input.qty === "number" ? input.qty : Number(input.qty);
    if (!Number.isFinite(qtyNumber) || qtyNumber <= 0) {
      return { ok: false, reason: "The quantity has to be more than zero.", field: "qty" };
    }
    if (qtyNumber > 999) return { ok: false, reason: "Keep the quantity to 999 or less.", field: "qty" };

    const unit = String(input.unit || "").toLowerCase();
    if (!UNITS.includes(unit)) {
      return { ok: false, reason: `Pick a unit from: ${UNITS.join(", ")}.`, field: "unit" };
    }

    const category = String(input.category || guessCategory(name)).toLowerCase();
    if (!CATEGORIES.includes(category)) {
      return { ok: false, reason: `Pick a category from: ${CATEGORIES.join(", ")}.`, field: "category" };
    }

    const location = String(input.location || "fridge").toLowerCase();
    if (!LOCATIONS.includes(location)) {
      return { ok: false, reason: `Pick a place from: ${LOCATIONS.join(", ")}.`, field: "location" };
    }

    const expires = String(input.expires || "").trim();
    if (!parseDay(expires)) {
      return { ok: false, reason: "Use the date it should be eaten by, as YYYY-MM-DD.", field: "expires" };
    }
    if (daysBetween(this.today(), expires) < 0) {
      return { ok: false, reason: "That date has already passed. Use the date it should be eaten by.", field: "expires" };
    }

    const note = String(input.note || "").trim().slice(0, 120);
    return { ok: true, value: { name, qty: qtyNumber, unit, category, location, expires, note } };
  }

  /**
   * Append one line to the activity history the charts read. Kept short, so a long-lived
   * shelf does not grow without bound.
   *
   * @param {string} kind - added, used or wasted.
   * @param {object} item - The stored item.
   * @param {number} [qty] - How much moved; the item's whole amount by default.
   */
  record(kind, item, qty = item.qty) {
    if (!Array.isArray(this.state.history)) this.state.history = [];
    this.state.history.push({
      on: this.today(),
      kind,
      name: item.name,
      qty,
      unit: item.unit,
    });
    if (this.state.history.length > 400) this.state.history = this.state.history.slice(-400);
  }

  /**
   * Put one item on the shelf.
   *
   * @param {object} input - name, qty, unit, category, expires, location, note.
   * @returns {object} A receipt, or a refusal.
   */
  addItem(input = {}) {
    const checked = this.checkAdd(input);
    if (!checked.ok) return checked;
    const value = checked.value;
    const item = {
      id: this.newId(value.name),
      name: value.name,
      qty: value.qty,
      unit: value.unit,
      category: value.category,
      location: value.location,
      expires: value.expires,
      addedOn: this.today(),
      note: value.note,
    };
    this.state.items.push(item);
    this.record("added", item);
    this.lastAction = "add";
    this.bump();
    this.render();
    return {
      ok: true,
      itemId: item.id,
      name: item.name,
      qty: item.qty,
      unit: item.unit,
      expires: item.expires,
      expiresLabel: this.dayLabel(item.expires),
      location: item.location,
      version: this.state.version,
      pantryCount: this.state.items.length,
    };
  }

  /**
   * Take some of an item out of the pantry because it was eaten.
   *
   * @param {object} input - itemId and qty.
   * @returns {object} A receipt, or a refusal.
   */
  consumeItem(input = {}) {
    const item = this.find(String(input.itemId || ""));
    if (!item) return { ok: false, reason: "There is no item with that id in the pantry. Read the pantry again.", field: "itemId" };
    const qtyNumber = typeof input.qty === "number" ? input.qty : Number(input.qty);
    if (!Number.isFinite(qtyNumber) || qtyNumber <= 0) {
      return { ok: false, reason: "Say how much was used, more than zero.", field: "qty" };
    }
    if (qtyNumber > item.qty) {
      return { ok: false, reason: `Only ${item.qty} ${item.unit} of ${item.name} is in the pantry.`, field: "qty" };
    }
    item.qty = Math.round((item.qty - qtyNumber) * 1000) / 1000;
    this.record("used", item, qtyNumber);
    this.lastAction = "consume";
    let removed = false;
    if (item.qty <= 0) {
      this.state.items = this.state.items.filter((entry) => entry.id !== item.id);
      removed = true;
    }
    this.bump();
    this.render();
    return {
      ok: true,
      itemId: item.id,
      name: item.name,
      usedQty: qtyNumber,
      leftQty: removed ? 0 : item.qty,
      unit: item.unit,
      removed,
      version: this.state.version,
      pantryCount: this.state.items.length,
    };
  }

  /**
   * Check a discard without changing anything, so the confirmation dialog can refuse
   * before it opens and show the visitor what would be logged.
   *
   * @param {object} input - itemId, qty, reason.
   * @returns {object} {ok: true, details} or {ok: false, reason, field}.
   */
  checkDiscard(input = {}) {
    const item = this.find(String(input.itemId || ""));
    if (!item) return { ok: false, reason: "There is no item with that id in the pantry.", field: "itemId" };
    const qtyNumber = input.qty === undefined || input.qty === null ? item.qty : Number(input.qty);
    if (!Number.isFinite(qtyNumber) || qtyNumber <= 0) {
      return { ok: false, reason: "Say how much to throw away, more than zero.", field: "qty" };
    }
    if (qtyNumber > item.qty) {
      return { ok: false, reason: `Only ${item.qty} ${item.unit} of ${item.name} is in the pantry.`, field: "qty" };
    }
    const reason = String(input.reason || "").trim();
    if (reason.length > 120) return { ok: false, reason: "Keep the reason to 120 characters or fewer.", field: "reason" };
    return {
      ok: true,
      details: {
        item: item.name,
        amount: `${qtyNumber} ${item.unit}`,
        expires: this.dayLabel(item.expires),
        recorded: "It goes into the waste log, which cannot be edited.",
        reason: reason || "not given",
      },
    };
  }

  /**
   * Throw food away: it leaves the pantry and is written to the waste log, which the page
   * never edits. This cannot be undone, so the visitor confirms it first.
   *
   * @param {object} input - itemId, qty, reason, expectedVersion.
   * @returns {object} A receipt, or a refusal.
   */
  discardItem(input = {}) {
    const checked = this.checkDiscard(input);
    if (!checked.ok) return checked;
    const expected = Number(input.expectedVersion);
    if (!Number.isFinite(expected)) {
      return { ok: false, reason: "Read the pantry first: the version is missing.", field: "expectedVersion" };
    }
    if (expected !== this.state.version) {
      return {
        ok: false,
        reason: `The pantry changed since you read it (version ${this.state.version}). Read it again before throwing anything away.`,
        field: "expectedVersion",
      };
    }
    const item = this.find(String(input.itemId));
    const qtyNumber = input.qty === undefined || input.qty === null ? item.qty : Number(input.qty);
    const entry = {
      id: `w-${Date.now().toString(36)}`,
      itemId: item.id,
      name: item.name,
      qty: qtyNumber,
      unit: item.unit,
      reason: String(input.reason || "").trim() || "not given",
      expired: expiryStatus(daysBetween(this.today(), item.expires)) === "expired",
      discardedOn: this.today(),
    };
    this.state.waste.push(entry);
    this.record("wasted", item, qtyNumber);
    this.lastAction = "discard";
    item.qty = Math.round((item.qty - qtyNumber) * 1000) / 1000;
    let removed = false;
    if (item.qty <= 0) {
      this.state.items = this.state.items.filter((other) => other.id !== item.id);
      removed = true;
    }
    this.bump();
    this.render();
    return {
      ok: true,
      wasteEntry: entry,
      removed,
      version: this.state.version,
      discardedThisMonth: this.getState().summary.discardedThisMonth,
    };
  }

  /**
   * What can be cooked from the pantry right now, and what is one or two ingredients
   * short. Nothing is changed; this only answers.
   *
   * @param {object} [input] - maxMinutes and includeAlmost.
   * @returns {object} The recipes, with what each one uses up and what is missing.
   */
  findRecipes(input = {}) {
    const maxMinutes = input.maxMinutes === undefined || input.maxMinutes === null ? 0 : Number(input.maxMinutes);
    if (!Number.isFinite(maxMinutes) || maxMinutes < 0) {
      return { ok: false, reason: "maxMinutes has to be a number of minutes, or left out.", field: "maxMinutes" };
    }
    const includeAlmost = input.includeAlmost !== false;
    const items = this.state.items.map((item) => ({
      name: item.name,
      key: item.name.toLowerCase(),
      qty: item.qty,
      unit: item.unit,
      daysLeft: daysBetween(this.today(), item.expires),
    }));
    const has = (ingredient) => items.some((item) => ingredientNames(ingredient).some((name) => item.key.includes(name)));
    const stock = (ingredient) =>
      items.find((item) => ingredientNames(ingredient).some((name) => item.key.includes(name)));
    const build = (recipe) => {
      const missing = recipe.ingredients.filter((ingredient) => !has(ingredient));
      const uses = recipe.ingredients.filter((ingredient) => has(ingredient)).map((ingredient) => {
        const item = stock(ingredient);
        return { ingredient, item: item.name, daysLeft: item.daysLeft };
      });      return {
        id: recipe.id,
        name: recipe.name,
        minutes: recipe.minutes,
        servings: recipe.servings,
        missing,
        uses,
        usesSoon: uses.filter((use) => use.daysLeft <= SOON_DAYS).map((use) => use.item),
      };
    };
    const withinTime = RECIPES.filter((recipe) => !maxMinutes || recipe.minutes <= maxMinutes);
    const built = withinTime.map(build);
    const cookNow = built.filter((recipe) => recipe.missing.length === 0);
    const almost = includeAlmost ? built.filter((recipe) => recipe.missing.length > 0 && recipe.missing.length <= 2) : [];
    cookNow.sort((left, right) => right.usesSoon.length - left.usesSoon.length || left.minutes - right.minutes);
    almost.sort((left, right) => left.missing.length - right.missing.length || left.minutes - right.minutes);
    return {
      ok: true,
      today: this.today(),
      todayLabel: this.dayLabel(this.today()),
      maxMinutes: maxMinutes || null,
      cookNow,
      almost,
      note:
        "cookNow lists recipes whose ingredients are all on the shelf. almost lists recipes one or two ingredients short. Nothing here checks how much of each item is left beyond it being on the shelf.",
    };
  }

  /**
   * Raise the version, so an irreversible action can tell that the page moved on.
   */
  bump() {
    this.state.version += 1;
    this.save(this.state);
  }

  /**
   * Draw the page from the state. Every operation calls it, so the page and the assistant
   * never disagree.
   */
  render() {
    if (typeof document === "undefined") return;
    const state = this.getState();
    const setText = (id, text) => {
      const node = document.getElementById(id);
      if (node) node.textContent = text;
    };
    setText("today-label", state.todayLabel);
    setText("stat-items", String(state.summary.items));
    setText("stat-soon", String(state.summary.useItSoon));
    setText("stat-soon-days", String(state.soonDays));
    setText("stat-expired", String(state.summary.expired));
    setText("stat-fresh", String(state.summary.fresh));
    setText("waste-month", String(state.summary.discardedThisMonth));
    setText("waste-eaten", String(state.summary.eatenThisMonth));
    setText("stat-wasted", String(state.summary.discardedThisMonth));
    setText("shelf-count", `${state.pantry.length} ${state.pantry.length === 1 ? "item" : "items"}`);
    setText(
      "shelf-summary",
      state.pantry.length
        ? `${state.summary.items} on the shelf · ${state.summary.useItSoon} to use soon · ${state.summary.fresh} with time left`
        : "The shelf is empty. Add what you brought home.",
    );

    const pantryList = document.getElementById("pantry-list");
    if (pantryList) {
      pantryList.replaceChildren();
      for (const item of state.pantry) {
        pantryList.append(this.rowFor(item));
      }
      if (!state.pantry.length) {
        const empty = document.createElement("li");
        empty.className = "empty";
        empty.textContent = "The shelf is empty. Add what you brought home.";
        pantryList.append(empty);
      }
    }

    const soonList = document.getElementById("soon-list");
    if (soonList) {
      soonList.replaceChildren();
      const soon = state.pantry.filter((item) => item.status !== "fresh");
      for (const item of soon) {
        const row = document.createElement("li");
        row.className = `soon-row soon-${item.status} flex items-center gap-2 rounded-lg px-2 py-1.5 text-slate-700 hover:bg-slate-50`;
        const dot = document.createElement("span");
        dot.className = `h-1.5 w-1.5 shrink-0 rounded-full ${PantryPage.DOT[item.status]}`;
        const text = document.createElement("span");
        text.className = "min-w-0 flex-1 truncate text-xs";
        text.textContent = `${item.name} — ${item.qty} ${item.unit} · ${item.daysLabel}`;
        const badge = document.createElement("span");
        badge.className = `shrink-0 ${PantryPage.BADGE[item.status]}`;
        badge.textContent = item.status === "expired" ? "past" : item.daysLeft === 0 ? "today" : `${item.daysLeft}d`;
        row.append(dot, text, badge);
        soonList.append(row);
      }
      if (!soon.length) {
        const row = document.createElement("li");
        row.className = "empty rounded-lg px-2 py-3 text-xs text-slate-500";
        row.textContent = "Nothing is about to turn. Good week.";
        soonList.append(row);
      }
    }

    const wasteList = document.getElementById("waste-list");
    if (wasteList) {
      wasteList.replaceChildren();
      for (const entry of state.wasteLog) {
        const row = document.createElement("li");
        row.className =
          "flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-sm text-slate-700";
        const tile = document.createElement("span");
        tile.className = "icon-tile h-7 w-7 rounded-lg bg-rose-50 text-rose-500 ring-rose-100";
        tile.append(icon("trash-2", "h-3.5 w-3.5"));
        const body = document.createElement("span");
        body.className = "min-w-0";
        const line = document.createElement("span");
        line.className = "block font-medium text-slate-800";
        line.textContent = `${entry.name} ${entry.qty} ${entry.unit} — ${entry.reason}`;
        const when = document.createElement("span");
        when.className = "block text-[11px] text-slate-400";
        when.textContent = `${entry.discardedOn}${entry.expired ? " · was past its date" : ""}`;
        body.append(line, when);
        row.append(tile, body);
        wasteList.append(row);
      }
      if (!state.wasteLog.length) {
        const row = document.createElement("li");
        row.className =
          "empty flex items-start gap-2.5 rounded-xl border border-dashed border-slate-200 px-3 py-3 text-sm text-slate-500";
        const tile = document.createElement("span");
        tile.className = "icon-tile h-7 w-7 rounded-lg bg-brand-50 text-brand-600 ring-brand-100";
        tile.append(icon("circle-check-big", "h-3.5 w-3.5"));
        const text = document.createElement("span");
        text.textContent = "Nothing thrown away yet. Every item you finish is one that never gets logged here.";
        row.append(tile, text);
        wasteList.append(row);
      }
    }

    this.renderRecipes();
    const message = document.getElementById("add-message");
    if (message) message.textContent = this.messages.add || "";
    const form = document.getElementById("add-form");
    if (form) {
      form.classList.toggle("has-message", Boolean(this.messages.add));
    }

    // ui.js draws the charts, filters and counters from this one event, so the page and
    // those views never disagree with the shelf.
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new window.CustomEvent("pantry:render", { detail: { ...state, action: this.lastAction } }));
    }
  }

  /**
   * One row of the pantry list, with its two buttons.
   *
   * @param {object} item - A described item.
   * @returns {HTMLElement} The row.
   */
  rowFor(item) {
    const row = document.createElement("li");
    row.className = `item item-${item.status}`;
    row.dataset.id = item.id;
    row.dataset.location = item.location;
    row.dataset.status = item.status;
    row.dataset.search = [item.name, item.category, item.location, item.expires, item.daysLabel, item.note]
      .join(" ")
      .toLowerCase();

    const tile = document.createElement("span");
    tile.className = `icon-tile ${PantryPage.PLACE[item.location] || PantryPage.PLACE.pantry}`;
    tile.title = PantryPage.PLACE_LABEL[item.location] || item.location;
    tile.append(icon(PantryPage.CATEGORY_ICON[item.category] || "package", "h-4 w-4"));

    const body = document.createElement("span");
    body.className = "min-w-0";
    const top = document.createElement("span");
    top.className = "flex min-w-0 items-center gap-1.5";
    const name = document.createElement("span");
    name.className = "item-name truncate text-sm font-medium text-slate-900";
    name.textContent = item.name;
    const kind = document.createElement("span");
    kind.className = "chip-slate hidden shrink-0 sm:inline-flex";
    kind.textContent = item.category;
    top.append(name, kind);

    const meta = document.createElement("span");
    meta.className = "item-amount mt-0.5 block truncate text-[11px] text-slate-500";
    const shortDate = PantryPage.shortDate(item.expires);
    meta.textContent = `${item.qty} ${item.unit} · ${PantryPage.PLACE_LABEL[item.location] || item.location} · eat by ${shortDate}`;
    if (item.note) {
      const note = document.createElement("span");
      note.className = "block truncate text-[11px] italic text-slate-400";
      note.textContent = item.note;
      body.append(top, meta, note);
    } else {
      body.append(top, meta);
    }

    const right = document.createElement("span");
    right.className = "flex items-center gap-1.5";
    const when = document.createElement("span");
    when.className = `item-when status-${item.status} ${PantryPage.BADGE[item.status]}`;
    when.textContent = item.daysLabel;
    const actions = document.createElement("span");
    actions.className = "item-actions row-actions";
    const use = document.createElement("button");
    use.type = "button";
    use.className = "icon-btn hover:bg-brand-50 hover:text-brand-700";
    use.dataset.action = "use";
    use.dataset.id = item.id;
    use.title = `Use one ${item.unit} of ${item.name}`;
    use.setAttribute("aria-label", `Use one ${item.unit} of ${item.name}`);
    use.append(icon("utensils", "h-4 w-4"));
    const bin = document.createElement("button");
    bin.type = "button";
    bin.className = "icon-btn hover:bg-rose-50 hover:text-rose-600";
    bin.dataset.action = "discard";
    bin.dataset.id = item.id;
    bin.title = `Throw ${item.name} away`;
    bin.setAttribute("aria-label", `Throw ${item.name} away`);
    bin.append(icon("trash-2", "h-4 w-4"));
    actions.append(use, bin);
    right.append(when, actions);
    row.append(tile, body, right);
    return row;
  }

  /**
   * Draw the cook-now panel from findRecipes().
   */
  renderRecipes() {
    const list = document.getElementById("recipe-list");
    if (!list) return;
    const result = this.findRecipes({});
    list.replaceChildren();
    for (const recipe of result.cookNow.slice(0, 4)) {
      const card = document.createElement("li");
      card.className =
        "recipe group rounded-xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/70 p-3 transition hover:border-brand-300 hover:shadow-soft";
      const head = document.createElement("div");
      head.className = "flex items-start justify-between gap-2";
      const title = document.createElement("p");
      title.className = "text-sm font-semibold leading-snug text-slate-900";
      title.textContent = recipe.name;
      const minutes = document.createElement("span");
      minutes.className = "chip-slate shrink-0";
      minutes.textContent = `${recipe.minutes} min`;
      head.append(title, minutes);
      const uses = document.createElement("p");
      uses.className = "mt-1 text-[11px] leading-relaxed text-slate-500";
      uses.textContent = `Uses ${recipe.uses.map((use) => use.item).join(", ")}`;
      card.append(head, uses);
      const soon = recipe.uses.filter((use) => use.daysLeft >= 0 && use.daysLeft <= SOON_DAYS);
      const past = recipe.uses.filter((use) => use.daysLeft < 0);
      if (past.length) {
        const flag = document.createElement("p");
        flag.className = "mt-1.5 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700 ring-1 ring-inset ring-rose-200";
        flag.append(icon("triangle-alert", "h-3 w-3"));
        flag.append(document.createTextNode(`Check ${past.map((use) => use.item).join(", ")} — past its date`));
        card.append(flag);
      }
      if (soon.length) {
        const flag = document.createElement("p");
        flag.className = "uses-soon mt-1.5 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200";
        flag.append(icon("clock", "h-3 w-3"));
        flag.append(document.createTextNode(`Saves ${soon.map((use) => use.item).join(", ")}`));
        card.append(flag);
      }
      const open = document.createElement("button");
      open.type = "button";
      open.className = "mt-2 block text-[11px] font-semibold text-brand-700 hover:text-brand-900";
      open.dataset.recipe = recipe.id;
      open.textContent = "Show the steps →";
      card.append(open);
      list.append(card);
    }
    if (!result.cookNow.length) {
      const card = document.createElement("li");
      card.className = "empty rounded-xl border border-dashed border-slate-200 px-3 py-4 text-xs text-slate-500";
      const short = result.almost[0];
      card.textContent = short
        ? `Nothing is complete today. Closest: ${short.name}, missing ${short.missing.join(", ")}.`
        : "Nothing on the shelf makes a full recipe yet.";
      list.append(card);
    }
  }

  /**
   * Put the sample shelf back, for a visitor who cleared it and wants the demo again.
   * It is the only operation that replaces the shelf wholesale, and the page asks first.
   *
   * @returns {object} The receipt.
   */
  resetSample() {
    const kept = Array.isArray(this.state.waste) ? this.state.waste : [];
    const history = Array.isArray(this.state.history) ? this.state.history.slice(-200) : [];
    this.state = starterState(this.today());
    this.state.waste = kept;
    this.state.history = history;
    this.state.version = 1;
    this.lastAction = "reset";
    this.save(this.state);
    this.messages.add = "The sample shelf is back.";
    this.render();
    return { ok: true, count: this.state.items.length, version: this.state.version };
  }

  /**
   * Handle the page's own add form.
   *
   * @param {SubmitEvent} event - The form submission.
   */
  onAddSubmit(event) {
    event.preventDefault();
    const value = (id) => {
      const field = document.getElementById(id);
      return field ? field.value : "";
    };
    const result = this.addItem({
      name: value("item-name"),
      qty: value("item-qty"),
      unit: value("item-unit"),
      category: value("item-category"),
      expires: value("item-expires"),
      location: value("item-location"),
    });
    this.messages.add = result.ok ? `Added ${result.name} (${result.qty} ${result.unit}).` : result.reason;
    if (result.ok) {
      const form = document.getElementById("add-form");
      if (form) form.reset();
      const name = document.getElementById("item-name");
      if (name) name.focus();
    }
    this.render();
  }

  /**
   * Handle the page's own buttons on the shelf.
   *
   * @param {MouseEvent} event - The click.
   */
  onListClick(event) {
    const button = event.target && event.target.closest ? event.target.closest("button[data-action]") : null;
    if (!button) return;
    const id = button.dataset.id;
    if (button.dataset.action === "use") {
      const result = this.consumeItem({ itemId: id, qty: 1 });
      this.messages.add = result.ok
        ? result.removed
          ? `${result.name} is finished and left the shelf.`
          : `Used 1 ${result.unit} of ${result.name}. ${result.leftQty} ${result.unit} left.`
        : result.reason;
      this.render();
    }
    if (button.dataset.action === "discard") {
      const item = this.find(id);
      if (!item) return;
      const reason = typeof window !== "undefined" && window.prompt
        ? window.prompt(`Throw away ${item.name}. Why? (This goes into the waste log.)`, "spoiled")
        : "spoiled";
      if (reason === null) return;
      const result = this.discardItem({ itemId: id, qty: item.qty, reason, expectedVersion: this.state.version });
      this.messages.add = result.ok ? `${result.wasteEntry.name} went into the waste log.` : result.reason;
      this.render();
    }
  }

  /**
   * Wire the page up and draw it once.
   */
  start() {
    if (typeof document === "undefined") return;
    const form = document.getElementById("add-form");
    if (form) form.addEventListener("submit", this.onAddSubmit.bind(this));
    const list = document.getElementById("pantry-list");
    if (list) list.addEventListener("click", this.onListClick.bind(this));
    const expires = document.getElementById("item-expires");
    if (expires) {
      const date = parseDay(this.today());
      date.setDate(date.getDate() + 7);
      expires.value = isoDay(date);
    }
    const reset = document.getElementById("shelf-reset");
    if (reset) reset.addEventListener("click", this.onResetClick.bind(this));
    this.render();
  }

  /**
   * Ask before replacing the shelf with the sample one, then do it.
   */
  onResetClick() {
    const question = "Put the sample shelf back? Everything currently on the shelf is replaced. The waste log is kept.";
    const confirmed = typeof window !== "undefined" && typeof window.confirm === "function" ? window.confirm(question) : true;
    if (!confirmed) return;
    this.resetSample();
  }
}

/** The page every module shares. site.js and site-actions.js import this. */
export const App = { page: null };

if (typeof window !== "undefined") {
  App.page = new PantryPage();
  App.page.start();
}
