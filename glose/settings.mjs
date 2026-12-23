import { anki, defaults, normalize } from "./core.mjs";
import { libreTranslateConfig, myMemoryPermission, readTei, wiktionaryPermission } from "./dictionary.mjs";

const get = (id) => document.getElementById(id);
const connect = get("connect");
get("origin").textContent = location.origin;
const ankiStatus = get("anki-status");
const dictionaryStatus = get("dictionary-status");
const sourceSelect = get("source");
const sourceButton = get("save-source");
const sourceStatus = get("source-status");
const libreUrl = get("libre-url");
const libreKey = get("libre-key");

function showSourceSettings() {
  const libre = sourceSelect.value === "libretranslate";
  get("libretranslate-settings").hidden = !libre;
  libreUrl.disabled = !libre;
  libreUrl.required = libre;
}

sourceSelect.onchange = showSourceSettings;
showSourceSettings();

get("source-form").onsubmit = async (event) => {
  event.preventDefault();
  sourceButton.disabled = true;
  const source = sourceSelect.value;
  try {
    const phraseFallback = get("phrase-fallback").checked;
    const settings = { source, phraseFallback };
    let permission;
    if (source === "mymemory") permission = myMemoryPermission;
    if (source === "wiktionary") permission = wiktionaryPermission;
    if (source === "libretranslate") {
      const config = libreTranslateConfig(libreUrl.value);
      settings.libreUrl = config.base;
      settings.libreKey = libreKey.value.trim();
      permission = config.permission;
    }
    if (phraseFallback) {
      permission = {
        ...myMemoryPermission,
        origins: [...new Set([...(permission?.origins ?? []), ...myMemoryPermission.origins])]
      };
    }
    if (permission && !(await browser.permissions.request(permission))) {
      sourceStatus.textContent = "Permission declined. The saved source is unchanged.";
      return;
    }
    await browser.storage.local.set(settings);
    sourceStatus.textContent = "Lookup source saved.";
  } catch (error) {
    sourceStatus.textContent = error.message;
  } finally {
    sourceButton.disabled = false;
  }
};

try {
  const settings = await browser.storage.local.get(defaults);
  for (const key of Object.keys(defaults)) get(key).value = settings[key];
  connect.disabled = false;
  const { source, libreUrl: server, libreKey: key, phraseFallback, imported = [] } =
    await browser.storage.local.get(["source", "libreUrl", "libreKey", "phraseFallback", "imported"]);
  sourceSelect.value = ["mymemory", "wiktionary", "libretranslate"].includes(source) ? source : "offline";
  libreUrl.value = server ?? "";
  libreKey.value = key ?? "";
  get("phrase-fallback").checked = Boolean(phraseFallback);
  showSourceSettings();
  sourceButton.disabled = false;
  dictionaryStatus.textContent = imported.length ? `${imported.length} imported entries.` : "Using bundled FreeDict and Glose expressions.";
} catch (error) {
  ankiStatus.textContent = error.message;
}

get("anki").onsubmit = async (event) => {
  event.preventDefault();
  connect.disabled = true;
  ankiStatus.textContent = "Checking AnkiConnect…";
  try {
    const settings = Object.fromEntries(Object.keys(defaults).map((key) => [key, get(key).value.trim()]));
    if (!settings.deck || !settings.model || !settings.front || !settings.back || settings.front === settings.back) {
      throw new Error("Enter a deck, note type, and two distinct field names.");
    }
    await browser.storage.local.set(settings);
    const [decks, models] = await Promise.all([anki("deckNames"), anki("modelNames")]);
    if (!decks.includes(settings.deck)) throw new Error(`Deck “${settings.deck}” does not exist.`);
    if (!models.includes(settings.model)) throw new Error(`Note type “${settings.model}” does not exist.`);
    const fields = await anki("modelFieldNames", { modelName: settings.model });
    if (!fields.includes(settings.front) || !fields.includes(settings.back)) {
      throw new Error(`Available fields: ${fields.join(", ")}.`);
    }
    ankiStatus.textContent = "Settings saved. Deck and fields verified.";
  } catch (error) {
    ankiStatus.textContent = error.message;
  } finally {
    connect.disabled = false;
  }
};

get("dictionary").onsubmit = async (event) => {
  event.preventDefault();
  const button = get("import");
  button.disabled = true;
  dictionaryStatus.textContent = "Importing…";
  try {
    const file = get("file").files[0];
    if (file.size > 20 * 1024 * 1024) throw new Error("Choose a dictionary file under 20 MB.");
    const source = await file.text();
    const rows = /\.(tei|xml)$/i.test(file.name)
      ? readTei(source)
      : source.split(/\r?\n/u).map((line) => line.split("\t").map((part) => part.trim()));
    const imported = rows.filter((row) => row.length === 2 && normalize(row[0]) && row[1]);
    if (!imported.length) throw new Error("No French–English entries found in this file.");
    await browser.storage.local.set({ imported });
    dictionaryStatus.textContent = `Imported ${imported.length} entries.`;
    event.target.reset();
  } catch (error) {
    dictionaryStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
};

