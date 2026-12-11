// Registers Pantry Pilot's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Every action wraps a method on App.page, so the assistant and the page's own buttons
// share one set of rules. The rules live in script.js, not here.
import { App, CATEGORIES, LOCATIONS, UNITS } from "./script.js";

/**
 * Describes the shelf's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * @param {object} actions - The runtime registry with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.findRecipesAction());
    actions.register(SiteActions.addItemAction());
    actions.register(SiteActions.consumeItemAction());
    actions.register(SiteActions.discardItemAction());
  }

  /**
   * The read that returns the shelf, its version and the page's facts.
   *
   * @returns {object} The action definition.
   */
  static readStateAction() {
    return {
      name: "get_pantry_state",
      description:
        "Read this visitor's shelf: today's date, every item with its id, amount, place and days left, the use-it-soon list, the waste log and what this site cannot do. Call it before answering anything about the pantry, and again in each turn that needs it: the visitor also changes the shelf on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  /** @returns {object} The page state as plain JSON. */
  static readState() {
    return App.page.getState();
  }

  /**
   * The read that answers what can be cooked from what is on the shelf.
   *
   * @returns {object} The action definition.
   */
  static findRecipesAction() {
    return {
      name: "find_recipes",
      description:
        "Answer which recipes the shelf can make right now, and which are one or two ingredients short, with what each uses up and when those items expire. It changes nothing. Call it for any cooking, meal or shopping question instead of reading the ingredients yourself.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          maxMinutes: {
            type: "integer",
            minimum: 0,
            maximum: 240,
            description: "Only recipes that take this many minutes or less. Leave it out for any length.",
          },
          includeAlmost: {
            type: "boolean",
            description: "Also list recipes one or two ingredients short. Default true.",
          },
        },
      },
      execute: SiteActions.findRecipes,
    };
  }

  /**
   * @param {object} args - maxMinutes and includeAlmost.
   * @returns {object} The recipes.
   */
  static findRecipes(args) {
    return App.page.findRecipes(args);
  }

  /**
   * The write that puts one item on the shelf.
   *
   * @returns {object} The action definition.
   */
  static addItemAction() {
    return {
      name: "add_item",
      description:
        "Put one item on the shelf. Call it only when the visitor says they brought something home or asks to add it. Ask for the eat-by date if they did not give one: it is required and cannot be guessed. Returns the item with its id and the new version, or ok false with the site's reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["name", "qty", "unit", "expires"],
        properties: {
          name: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "The item as the visitor said it, such as Spinach or Greek yogurt.",
          },
          qty: {
            type: "number",
            minimum: 0.1,
            maximum: 999,
            description: "How much, as a number. 2 for two bags, 0.5 for half a kilo.",
          },
          unit: {
            type: "string",
            enum: UNITS,
            description: "The unit for qty.",
          },
          category: {
            type: "string",
            enum: CATEGORIES,
            description: "The kind of food. Leave it out and the site guesses from the name.",
          },
          location: {
            type: "string",
            enum: LOCATIONS,
            description: "Where it is kept. Default fridge.",
          },
          expires: {
            type: "string",
            format: "date",
            description: "The eat-by date as YYYY-MM-DD. Convert 'Friday' or 'in three days' with today's date from website_get_pantry_state.",
          },
          note: {
            type: "string",
            maxLength: 120,
            description: "Optional short note, such as where it was bought.",
          },
        },
      },
      execute: SiteActions.addItem,
    };
  }

  /**
   * @param {object} args - The validated arguments.
   * @returns {object} The receipt, or the site's refusal.
   */
  static addItem(args) {
    return App.page.addItem(args);
  }

  /**
   * The write that takes eaten food off the shelf.
   *
   * @returns {object} The action definition.
   */
  static consumeItemAction() {
    return {
      name: "consume_item",
      description:
        "Record that some of an item was eaten, so the shelf goes down. Call it only when the visitor says they used or ate something, with the item id from website_get_pantry_state. Returns what is left, or ok false with the site's reason. Does not throw anything away.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["itemId", "qty"],
        properties: {
          itemId: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "The item's id, copied from website_get_pantry_state.",
          },
          qty: {
            type: "number",
            minimum: 0.1,
            maximum: 999,
            description: "How much was used, in the item's own unit.",
          },
        },
      },
      execute: SiteActions.consumeItem,
    };
  }

  /**
   * @param {object} args - The validated arguments.
   * @returns {object} The receipt, or the site's refusal.
   */
  static consumeItem(args) {
    return App.page.consumeItem(args);
  }

  /**
   * The irreversible action: throwing food away writes the waste log, which cannot be
   * edited. The browser asks the visitor first.
   *
   * @returns {object} The action definition.
   */
  static discardItemAction() {
    return {
      name: "discard_item",
      description:
        "Throw food away and write it into the waste log, which the page never edits. Call it only when the visitor says something is spoiled or asks to throw it away. First ask which item and why. In the turn you call it, first call website_get_pantry_state and wait for its result: it needs the current version, and results from earlier turns are not kept. The browser asks the visitor to confirm. Returns the waste entry, or ok false with the site's reason.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["itemId", "expectedVersion"],
        properties: {
          itemId: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "The item's id, copied from website_get_pantry_state in this turn.",
          },
          qty: {
            type: "number",
            minimum: 0.1,
            maximum: 999,
            description: "How much to throw away, in the item's unit. Leave it out for all of it.",
          },
          reason: {
            type: "string",
            maxLength: 120,
            description: "Why it is being thrown away, in the visitor's words, such as spoiled or forgotten.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest version from website_get_pantry_state in this turn, or from a change made after that read.",
          },
        },
      },
      execute: SiteActions.discardItem,
    };
  }

  /**
   * @param {object} args - The confirmed arguments.
   * @returns {object} The waste entry, or the site's refusal.
   */
  static discardItem(args) {
    return App.page.discardItem(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
