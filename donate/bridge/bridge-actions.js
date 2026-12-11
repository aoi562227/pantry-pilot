// The actions Open Fridge shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page. Only the names in the manifest's "actions.agentTools" reach a partner's agents.
//
// Everything shared here is already on the public page: the fridges, their hours, what
// they take and the rules. Nothing about a visitor, a donation or a household is shared.
import { fridgeInfo } from "../fridge-data.js";

/**
 * Shares this site's public fridge facts with any agent site that calls its network.
 */
class BridgeActions {
  /** Every site on the web, because this read returns only what the public page shows. */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared read.
   *
   * @param {object} actions - The runtime registry with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.fridgeInfoAction());
  }

  /**
   * Describe the shared read of the fridges and the rules.
   *
   * @returns {object} The action definition.
   */
  static fridgeInfoAction() {
    return {
      name: "get_fridge_info",
      description:
        "Read the Open Fridge page's facts: every community fridge in Marrow Point with its address, opening hours, what it accepts and refuses, the shared rules, and whether a drop-off can be booked. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readInfo,
    };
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

export const registerActions = BridgeActions.registerActions;
