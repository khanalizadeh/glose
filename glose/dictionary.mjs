import { normalize } from "./core.mjs";

export function readTei(source) {
  const xml = new DOMParser().parseFromString(source, "application/xml");
  if (xml.querySelector("parsererror") || xml.documentElement.localName !== "TEI") {
    throw new Error("This file is not a valid TEI dictionary.");
  }
  const rows = [];
  for (const entry of xml.querySelectorAll("entry")) {
    const meanings = Array.from(entry.querySelectorAll('cit[type="trans"] > quote'), (quote) => quote.textContent.trim());
    for (const example of entry.querySelectorAll('cit[type="example"]')) {
      const phrase = example.querySelector("quote")?.textContent.trim();
      const translation = example.querySelector('note[type="def"]')?.textContent.trim();
      if (phrase && translation) rows.push([phrase, translation]);
    }
    for (const orth of entry.querySelectorAll(":scope > form orth")) {
      for (const meaning of meanings) rows.push([orth.textContent.trim(), meaning]);
    }
  }
  return rows;
}

export const myMemoryPermission = { origins: ["https://api.mymemory.translated.net/*"], data_collection: ["websiteContent"] };

export async function onlineMeanings(selection) {
  if (new TextEncoder().encode(selection).length > 500) {
    throw new Error("MyMemory accepts up to 500 bytes per lookup. Select a shorter phrase.");
  }
  if (!(await browser.permissions.contains(myMemoryPermission))) {
    throw new Error("Enable MyMemory access in Glose settings.");
  }
  const url = new URL("https://api.mymemory.translated.net/get");
  url.search = new URLSearchParams({ q: selection, langpair: "fr|en" });
  const response = await fetch(url, {
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`MyMemory returned HTTP ${response.status}.`);
  const data = await response.json();
  if (Number(data.responseStatus) !== 200 || data.quotaFinished === true) {
    throw new Error("MyMemory could not translate this selection. Its free quota may be exhausted.");
  }
  const meaning = data.responseData?.translatedText;
  return typeof meaning === "string" && meaning.trim() ? [meaning.trim()] : [];
}

export const wiktionaryPermission = {
  origins: ["https://en.wiktionary.org/*"],
  data_collection: ["websiteContent"]
};

const lexicalHeadings = /^(Adjective|Adverb|Article|Circumfix|Conjunction|Contraction|Determiner|Idiom|Infix|Interjection|Noun|Numeral|Participle|Particle|Phrase|Postposition|Prefix|Preposition|Pronoun|Proper noun|Proverb|Suffix|Verb)(?: \d+)?$/i;

export function readWiktionary(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const meanings = new Set();
  let french = false;
  let lexical = false;
  for (const element of template.content.querySelectorAll("h2, h3, h4, h5, h6, ol")) {
    if (element.tagName !== "OL") {
      const heading = element.cloneNode(true);
      heading.querySelectorAll(".mw-editsection").forEach((edit) => edit.remove());
      const text = heading.textContent.trim();
      if (element.tagName === "H2") french = text === "French";
      lexical = french && lexicalHeadings.test(text);
    } else if (lexical && !element.parentElement.closest("ol, ul, dl, table")) {
      for (const item of element.querySelectorAll(":scope > li")) {
        const definition = item.cloneNode(true);
        definition.querySelectorAll("ul, ol, dl, table, sup.reference").forEach((node) => node.remove());
        const meaning = definition.textContent.replace(/\s+/gu, " ").trim();
        if (meaning) meanings.add(meaning);
      }
    }
  }
  return [...meanings];
}

export async function wiktionaryLookup(selection) {
  if (!(await browser.permissions.contains(wiktionaryPermission))) {
    throw new Error("Enable Wiktionary access in Glose settings.");
  }
  const normalized = normalize(selection);
  const title = selection.trim().replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, "").normalize("NFC");
  for (const page of new Set([title, normalized].filter(Boolean))) {
    const url = new URL("https://en.wiktionary.org/w/api.php");
    url.search = new URLSearchParams({
      action: "parse", page, prop: "text", format: "json", formatversion: "2",
      redirects: "1", disableeditsection: "1"
    });
    const data = await fetchJson(url, "Wiktionary", {
      headers: { "Api-User-Agent": "Glose/1.2 (Firefox French vocabulary extension)" }
    });
    if (data.error?.code === "missingtitle" || data.error?.code === "invalidtitle") continue;
    if (typeof data.parse?.text !== "string") throw new Error("Wiktionary could not load the entry.");
    const meanings = readWiktionary(data.parse.text);
    if (meanings.length) {
      const entry = new URL("/wiki/" + encodeURIComponent(data.parse.title || page), url);
      entry.hash = "French";
      return { meanings, url: entry.href };
    }
  }
  return { meanings: [] };
}

export function libreTranslateConfig(input) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error("Enter a full LibreTranslate URL, such as http://localhost:5000.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("Use an HTTP or HTTPS server URL without credentials, a query, or a fragment.");
  }
  url.pathname = url.pathname.replace(/\/+$/u, "").replace(/\/translate$/u, "") + "/";
  return {
    base: url.href,
    endpoint: new URL("translate", url),
    permission: { origins: [`${url.protocol}//${url.hostname}/*`], data_collection: ["websiteContent"] }
  };
}

export async function libreTranslateMeanings(selection, server, apiKey) {
  const { endpoint, permission } = libreTranslateConfig(server);
  if (!(await browser.permissions.contains(permission))) {
    throw new Error("Enable access to your LibreTranslate server in Glose settings.");
  }
  const data = await fetchJson(endpoint, "LibreTranslate", {
    method: "POST",
    body: new URLSearchParams({
      q: selection, source: "fr", target: "en", format: "text",
      ...(apiKey && { api_key: apiKey })
    })
  });
  if (typeof data.translatedText !== "string") throw new Error("LibreTranslate returned no translation.");
  return [data.translatedText.trim()].filter(Boolean);
}

async function fetchJson(url, provider, options) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(10000)
    });
  } catch {
    throw new Error(`Could not reach ${provider}. Check the connection and try again.`);
  }
  if (!response.ok) throw new Error(`${provider} returned HTTP ${response.status}.`);
  return response.json();
}
