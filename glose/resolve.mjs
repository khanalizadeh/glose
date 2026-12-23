import { dictionaryIndex, lookup } from "./core.mjs";
import { libreTranslateMeanings, onlineMeanings, readTei, wiktionaryLookup } from "./dictionary.mjs";

let bundled;
async function loadBundled() {
  const [starter, freedict] = await Promise.all([fetch("dictionary.json"), fetch("fra-eng.tei")]);
  if (!starter.ok || !freedict.ok) throw new Error("Could not load the bundled dictionary.");
  const expressions = (await starter.json()).flatMap(([term, gloss]) =>
    gloss.split(";").map((sense) => [term, sense])
  );
  return [...expressions, ...readTei(await freedict.text())];
}

export async function resolveSelection(selection) {
  const { source, libreUrl, libreKey, imported = [], phraseFallback } =
    await browser.storage.local.get(["source", "libreUrl", "libreKey", "imported", "phraseFallback"]);
  let entryLabel;
  let sourceUrl;
  let meanings;
  if (source === "wiktionary") {
    ({ meanings, url: sourceUrl } = await wiktionaryLookup(selection));
    entryLabel = "Definitions from Wiktionary";
  } else if (source === "libretranslate") {
    meanings = await libreTranslateMeanings(selection, libreUrl, libreKey);
    entryLabel = "Translation from LibreTranslate";
  } else if (source === "mymemory") {
    meanings = await onlineMeanings(selection);
    entryLabel = "Translation from MyMemory";
  } else {
    bundled ??= loadBundled().catch((error) => {
      bundled = undefined;
      throw error;
    });
    const result = lookup(dictionaryIndex([...(await bundled), ...imported]), selection);
    meanings = result.meanings;
    entryLabel = `Dictionary entry: ${result.headword}`;
  }

  if (!meanings.length && source !== "mymemory" && phraseFallback && /\p{L}\s+\p{L}/u.test(selection)) {
    meanings = await onlineMeanings(selection);
    entryLabel = "Translation from MyMemory";
  }
  return { meanings, entryLabel, sourceUrl };
}