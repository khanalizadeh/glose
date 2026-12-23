// Firefox uses the last evaluated value as the result of executeScript.
(() => {
  if (globalThis.gloseMode) {
    globalThis.gloseMode.abort();
    delete globalThis.gloseMode;
    return false;
  }

  const controller = new AbortController();
  const options = { signal: controller.signal, capture: true };
  globalThis.gloseMode = controller;
  let selecting = false;
  let timer;
  let previous = window.getSelection()?.toString().trim() ?? "";

  function surroundingSentence(range) {
    const node = range.commonAncestorContainer;
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    const block = element?.closest("p, li, blockquote, figcaption, td, dd, dt, h1, h2, h3, h4, h5, h6, div");
    if (!block) return "";
    const prefix = range.cloneRange();
    prefix.selectNodeContents(block);
    prefix.setEnd(range.startContainer, range.startOffset);
    const start = prefix.toString().length;
    prefix.setEnd(range.endContainer, range.endOffset);
    const end = prefix.toString().length;
    const sentences = new Intl.Segmenter("fr", { granularity: "sentence" }).segment(block.textContent);
    return Array.from(sentences)
      .filter(({ index, segment }) => index < end && index + segment.length > start)
      .map(({ segment }) => segment.trim())
      .join(" ").replace(/\s+/gu, " ").trim().slice(0, 1000);
  }
  function scheduleLookup() {
    clearTimeout(timer);
    const text = window.getSelection()?.toString().trim() ?? "";
    if (!text) previous = "";
    if (selecting || !text || text === previous) return;
    timer = setTimeout(() => {
      previous = text;
      const selection = window.getSelection();
      if (selection?.rangeCount && selection.toString().trim() === text) {
        const context = surroundingSentence(selection.getRangeAt(0));
        browser.runtime.sendMessage({ type: "glose-selection", text: text.slice(0, 501), context })
          .catch((error) => console.warn("Glose could not open the lookup window.", error));
      }
    }, 250);
  }

  document.addEventListener("selectionchange", scheduleLookup, options);
  document.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    selecting = true;
    clearTimeout(timer);
  }, options);

  function finishSelection(event) {
    if (!event.isPrimary) return;
    selecting = false;
    scheduleLookup();
  }

  window.addEventListener("pointerup", finishSelection, options);
  window.addEventListener("pointercancel", finishSelection, options);
  window.addEventListener("blur", () => { selecting = false; }, options);
  window.addEventListener("pagehide", () => {
    controller.abort();
    delete globalThis.gloseMode;
  }, options);
  controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  return true;
})();