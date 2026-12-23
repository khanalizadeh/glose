import { anki, defaults, makeNote } from "./core.mjs";


const get = (id) => document.getElementById(id);
const params = new URLSearchParams(location.hash.slice(1));
const selection = params.get("text") ?? "";
const context = params.get("context") ?? "";
if (context) {
  get("context-option").hidden = false;
  get("context").textContent = context;
}
const english = get("english");
const french = get("french");
const senses = get("senses");
const save = get("save");
const status = get("save-status");

get("settings").onclick = () => browser.runtime.openOptionsPage();
senses.onchange = () => { english.value = senses.value; };

document.querySelector("form").onsubmit = async (event) => {
  event.preventDefault();
  if (save.disabled) return;
  const front = english.value.trim();
  const back = french.value.trim();
  if (!front || !back) {
    status.textContent = "Enter both sides of the card.";
    return;
  }
  save.disabled = true;
  status.textContent = "Adding card…";
  try {
    const settings = await browser.storage.local.get(defaults);
    const sentence = get("include-context").checked ? context : "";
    const id = await anki("addNote", { note: makeNote(settings, front, back, sentence) });
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error("AnkiConnect did not confirm the note.");
    status.textContent = `Added to ${settings.deck}.`;
  } catch (error) {
    status.textContent = error.message;
    save.disabled = false;
  }
};

if (!selection || selection.length > 500) {
  get("lookup-status").textContent = "Select a French word or short phrase of up to 500 characters.";
} else {
  get("selection").textContent = selection;
  french.value = selection;
  get("lookup-status").textContent = "Looking up your selection…";
  try {
    const { meanings, entryLabel, sourceUrl, error } = await browser.runtime.sendMessage({
      type: "glose-resolve", text: selection
    });
    if (error) throw new Error(error);
    for (const meaning of meanings) senses.add(new Option(meaning, meaning));
    senses.disabled = !meanings.length;
    english.value = meanings[0] ?? "";
    get("lookup-status").textContent = meanings.length
      ? entryLabel
      : "No matching entry. Enter a meaning manually or choose another lookup source in Settings.";
    if (sourceUrl) {
      const link = document.createElement("a");
      link.href = sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "View Wiktionary entry";
      get("lookup-status").append(" · ", link);
    }
  } catch (error) {
    get("lookup-status").textContent = `${error.message} You can still enter a meaning manually.`;
  }
  save.disabled = false;
}

