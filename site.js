// Mounts the assistant inside the page. Load it with:
//   <script type="module" src="site.js"></script>
// The page needs the mount markup from the assistant section in index.html.
import { App } from "./script.js";

/**
 * Boots the browser runtime in the page's assistant section.
 *
 * It points the runtime at this folder, so the manifest, network and actions load from
 * the same place as the page. Before an irreversible action, it shows its own
 * confirmation dialog, written for the visitor.
 */
export class AssistantMount {
  /** The first chat message once the visitor has a key: what the assistant can do here. */
  static GREETING =
    "I can read your shelf with you: what is about to turn, what you can cook tonight, and what you brought home, used or threw away. Ask in your own words. I will not change anything you cannot undo without asking you first.";

  /** The confirmation dialog's words for the shelf's irreversible action. */
  static DIALOGS = {
    discard_item: {
      title: "Throw this away?",
      sentence: "It leaves the shelf and is written into the waste log, which cannot be edited afterwards.",
      confirm: "Throw it away",
      decline: "Keep it",
    },
  };

  /**
   * Boot the runtime and report the result in the status line.
   *
   * @returns {Promise<object|null>} The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      const needsKey = AssistantMount.needsKey(booted.engine);
      status.textContent = needsKey
        ? "No model key yet. The live demo beside this panel runs without one. To talk to the real agent, open ⚙ AI model settings."
        : "Assistant connected to this page.";
      status.className = needsKey
        ? "mx-4 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        : "mx-4 mt-4 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-xs text-brand-900";
      if (needsKey) {
        AssistantMount.explain();
      } else {
        AssistantMount.greet();
      }
      // The runtime opens its settings panel when it has no key. The page keeps the key
      // panel available but collapsed: the live demo is the first thing a visitor meets.
      const settings = document.querySelector("#agent-app details.ns-settings");
      if (settings) settings.removeAttribute("open");
      // ui.js reads this to say whether the real agent is available.
      if (typeof window !== "undefined") {
        window.pantryAssistant = { engine: booted.engine, needsKey };
        window.dispatchEvent(new window.CustomEvent("pantry:assistant", { detail: { needsKey } }));
      }
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      status.textContent = "The assistant could not load. You can still use the page directly.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Tell whether the chat needs the visitor's key before it can answer.
   *
   * @param {object} engine - The runtime's engine.
   * @returns {boolean} True when the site uses a real model, does not pay for it, and has no key.
   */
  static needsKey(engine) {
    return !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
  }

  /**
   * Say, in the chat, what works without a key. The runtime's own setup paragraph is long
   * and reads like an error; this is the same fact in one sentence, next to a demo that
   * needs no key at all.
   */
  static explain() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent =
        "I read this shelf for real once a model key is added — open ⚙ AI model settings below. Until then the live demo beside this panel runs the same five actions without a key, and changes this shelf for real.";
    }
  }

  /** Replace the runtime's general first chat message with GREETING. */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. This page's own irreversible
   * action gets the dialog below; anything else, such as a partner site's action, gets the
   * runtime's own dialog.
   *
   * @param {Array<object>} items - The actions waiting for confirmation.
   * @returns {Promise<boolean>} True when the visitor confirms.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(
            `Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`,
          );
        }
      }
    }
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        // A dialog would offer a button that cannot work. The runtime runs nothing.
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Ask the visitor, with the runtime's consent card, whether to contact a partner site.
   *
   * @param {object} info - What the card shows.
   * @returns {Promise<string>} The card's answer.
   */
  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  /** Name the newest consent card after its title, for screen readers. */
  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action.
   *
   * @param {object} item - An action waiting for confirmation.
   * @returns {object} The words, details, exact call and any refusal.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Give the readable details of the discard, from the page's own read-only check, so no
   * rule is copied here. When the check refuses the call, return {refusal: reason} and no
   * dialog opens.
   *
   * @param {string} action - The action name.
   * @param {object} args - The action's arguments.
   * @returns {object} Details by label, or {refusal}.
   */
  static reviewDetails(action, args) {
    if (action === "discard_item") {
      const check = App.page.checkDiscard(args);
      if (!check.ok) {
        return { refusal: check.reason };
      }
      return {
        Item: check.details.item,
        Amount: check.details.amount,
        "Eat-by date": check.details.expires,
        Reason: check.details.reason,
        "What happens": check.details.recorded,
      };
    }
    return {};
  }

  /**
   * Open the confirmation dialog.
   *
   * @param {object} content - What the dialog says, from dialogContent().
   * @param {Function} resolve - Receives true when the visitor confirms.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Remove the closed dialog and report the visitor's choice.
   *
   * @param {HTMLDialogElement} dialog - The dialog that just closed.
   * @param {Function} resolve - Receives true when the visitor pressed the confirm button.
   */
  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  /** Put focus back in the chat input when a dialog left it on the page body. */
  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

// Boot only in a browser. Node tests import this file to check the dialog's words.
if (typeof window !== "undefined") {
  await AssistantMount.start();
}
