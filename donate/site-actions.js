// Registers Open Fridge's own read with the agent runtime, for visitors on this page.
// agent-manifest.json loads this module through "actions.module".
import { fridgeInfo } from "./fridge-data.js";

/**
 * Describes the fridge page's read as an action the agents can call on this page.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * @param {object} actions - The runtime registry with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({
      name: "get_fridge_info",
      description:
        "Read this page's facts: every community fridge in Marrow Point with its address, opening hours, what it accepts and refuses, the shared rules, and whether a drop-off can be booked. Call it before answering about the fridges. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readInfo,
    });
  }

  /**
   * Return the public fridge facts.
   *
   * @returns {object} The fridges, rules and drop-off note.
   */
  static readInfo() {
    return fridgeInfo();
  }
}

export const registerActions = SiteActions.registerActions;
