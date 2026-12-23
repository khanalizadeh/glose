export const defaults = { deck: "Default", model: "Basic", front: "Front", back: "Back", apiKey: "" };

export function normalize(text) {
  return text.normalize("NFC").toLowerCase()
    .replace(/[’‘ʼ]/gu, "'")
    .replace(/[‐‑]/gu, "-")
    .trim().replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, "")
    .replace(/\s+/gu, " ");
}

export function dictionaryIndex(rows) {
  const index = new Map();
  for (const [headword, meaning] of rows) {
    const key = normalize(headword);
    if (!key || !meaning.trim()) continue;
    if (!index.has(key)) index.set(key, new Set());
    index.get(key).add(meaning.trim());
  }
  return index;
}

export function lookup(index, selection) {
  const key = normalize(selection);
  const exact = index.get(key);
  if (exact) return { headword: key, meanings: [...exact] };
  const stripped = key.replace(/^(?:(?:l|d|qu)'|(?:les|des|une|un|la|le) )/u, "");
  if (index.has(stripped)) return { headword: stripped, meanings: [...index.get(stripped)] };
  if (/^\p{L}{4,}$/u.test(stripped)) {
    const singular = stripped.replace(/[sx]$/u, "");
    const candidates = [
      singular, singular.replace(/e$/u, ""), stripped.replace(/aux$/u, "al"),
      singular.replace(/euse$/u, "eux"), singular.replace(/ive$/u, "if")
    ];
    for (const candidate of candidates) {
      if (index.has(candidate)) return { headword: candidate, meanings: [...index.get(candidate)] };
    }
  }
  return { headword: key, meanings: [] };
}
export async function anki(action, params = {}) {
  const { apiKey } = await browser.storage.local.get(defaults);
  let response;
  try {
    response = await fetch("http://127.0.0.1:8765/", {
      method: "POST",
      body: JSON.stringify({ action, version: 6, params, ...(apiKey && { key: apiKey }) }),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new Error("Could not reach AnkiConnect. Make sure Anki Desktop is open and the add-on is running.");
  }
  if (!response.ok) throw new Error(`AnkiConnect returned HTTP ${response.status}.`);
  const data = await response.json();
  if (data.error !== null) throw new Error(data.error || "Unexpected response from AnkiConnect.");
  return data.result;
}

function escapeField(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replace(/\r?\n/g, "<br>");
}

export function makeNote(settings, english, french, context = "") {
  return {
    deckName: settings.deck,
    modelName: settings.model,
    fields: {
      [settings.front]: escapeField(english),
      [settings.back]: escapeField(context ? french + "\n\n" + context : french)
    },
    options: { allowDuplicate: true },
    tags: ["glose", "french"]
  };
}
