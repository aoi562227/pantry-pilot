// Mounts the assistant on the Open Fridge page. Load it with:
//   <script type="module" src="site.js"></script>
// The page has only a read action, so there is nothing to confirm.

/**
 * Boots the browser runtime in the page's assistant section.
 */
export class AssistantMount {
  /** The first chat message once the visitor has a key. */
  static GREETING =
    "I can tell you which community fridge is open, what it takes and what it refuses, and how dropping food off works. Ask in your own words.";

  /** This page has no action that cannot be undone. */
  static DIALOGS = {};

  /**
   * Boot the runtime and report the result in the status line.
   *
   * @returns {Promise<object|null>} The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      const needsKey = !booted.engine.mockLLM
        && !booted.engine.publisherFundedLLM
        && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      status.textContent = needsKey
        ? "No model key yet. The fridge cards above answer the common questions; to talk to the real agent, open ⚙ AI model settings."
        : "Assistant connected to this page.";
      status.className = needsKey
        ? "mx-4 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        : "mx-4 mt-4 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-xs text-brand-900";
      if (needsKey) {
        AssistantMount.explain();
      } else {
        AssistantMount.greet();
      }
      const settings = document.querySelector("#agent-app details.ns-settings");
      if (settings) settings.removeAttribute("open");
      return booted.engine;
    } catch (error) {
      status.textContent = "The assistant could not load. The fridge list below still works.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /** One sentence for a visitor with no key, instead of the runtime's setup paragraph. */
  static explain() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent =
        "I answer from this page's fridge list once a model key is added — open ⚙ AI model settings below. Until then the cards above answer the same questions.";
    }
  }

  /** Replace the runtime's general first chat message with GREETING. */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
