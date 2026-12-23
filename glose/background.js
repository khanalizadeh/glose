browser.runtime.onInstalled.addListener(() => {
  browser.menus.create({
    id: "glose-lookup",
    title: "Look up with Glose",
    contexts: ["selection"]
  });
});

async function openLookup(selection, context = "") {
  const text = selection?.trim();
  if (!text) return;
  const url = new URL(browser.runtime.getURL("lookup.html"));
  url.hash = new URLSearchParams({ text: text.slice(0, 501), context: context.slice(0, 1000) });
  await browser.windows.create({ url: url.href, type: "popup", width: 540, height: 630 });
}

browser.menus.onClicked.addListener(async (info) => {
  if (info.menuItemId === "glose-lookup") await openLookup(info.selectionText);
});

let recentLookup;
browser.storage.onChanged.addListener(() => { recentLookup = undefined; });

function resolveLookup(text) {
  if (recentLookup?.text === text && Date.now() - recentLookup.time < 30000) return recentLookup.result;
  const result = import("./resolve.mjs").then(({ resolveSelection }) => resolveSelection(text))
    .catch((error) => {
      if (recentLookup?.result === result) recentLookup = undefined;
      return { error: error.message };
    });
  recentLookup = { text, time: Date.now(), result };
  return result;
}

browser.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "glose-resolve" && typeof message.text === "string" &&
      message.text.trim() && message.text.length <= 500) {
    return resolveLookup(message.text);
  }
  if (message?.type === "glose-selection" && sender.tab && sender.frameId === 0 &&
      typeof message.text === "string" && message.text.length <= 501) {
    return openLookup(message.text, typeof message.context === "string" ? message.context : "");
  }
  return undefined;
});

browser.action.onClicked.addListener(async (tab) => {
  const tabId = tab.id;
  try {
    const [{ result: enabled }] = await browser.scripting.executeScript({
      target: { tabId },
      files: ["selection-mode.js"]
    });
    await Promise.all([
      browser.action.setBadgeText({ tabId, text: enabled ? "ON" : "" }),
      browser.action.setTitle({ tabId, title: enabled ? "Disable Glose mode" : "Enable Glose mode" })
    ]);
  } catch {
    await Promise.allSettled([
      browser.action.setBadgeText({ tabId, text: "!" }),
      browser.action.setTitle({ tabId, title: "Glose mode is unavailable on this page" })
    ]);
  }
});
