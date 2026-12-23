# Glose

Glose is a Firefox extension for reading French. It looks up selected words and expressions offline and adds cards to Anki Desktop with English on the front and French on the back.

## Install

1. In Anki Desktop, open **Tools → Add-ons → Get Add-ons** and install [AnkiConnect](https://ankiweb.net/shared/info/2055492159). Restart Anki and leave it open.
2. In Firefox, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and choose `glose/manifest.json`. Firefox removes temporary extensions when it restarts. Load it again after restarting.
3. Right-click Glose in the toolbar or Extensions menu and choose **Manage Extension → Preferences** to open its settings. The defaults are the **Default** deck and **Basic** note type. If your Anki collection uses different names, enter them and click **Save and test connection**. Use a single-card note type whose template shows the English field first.
4. If AnkiConnect reports an origin error, add the exact Firefox extension origin shown on the settings page (the `moz-extension://<uuid>` portion) to AnkiConnect's `webCorsOriginList` and restart Anki. Keep AnkiConnect bound to loopback. See the [AnkiConnect documentation](https://github.com/ankiultimate/anki-connect).

## Look up and save

Click Glose in the Firefox toolbar to enable Glose mode on the current page. The **ON** badge indicates that selecting a French word or short phrase opens the lookup window automatically. Click the toolbar button again to turn it off. Mode applies to the current page and resets on navigation or reload. You can also right-click a selection and choose **Look up with Glose** for a one-off lookup. Try `en revanche`, `tout à coup`, or `prendre en compte`. Pick the meaning that fits the article, edit either side if needed, and click **Add to Anki**. Glose keeps the selected French on the back. In Glose mode, check **Include sentence on the French side** to append the surrounding text when available. When no entry matches, you can type the English meaning yourself.

Glose bundles the complete [FreeDict French–English 0.4.1 source](https://github.com/freedict/fd-dictionaries/blob/master/fra-eng/fra-eng.tei) with 8,505 headwords, plus Glose Lookup matches whole entries, with punctuation normalization and a leading-article fallback. For single words, Glose can try common plural and feminine variants, such as inoubliables → inoubliable. The card keeps the original French selection.

## Expand the dictionary

Download the French–English source archive from [FreeDict](https://freedict.org/downloads/), extract the `.tei` file, and import that file in Glose settings. You can also import a UTF-8 TSV with no header and two columns per line, French first and English second. Use separate rows for different senses. Imported records persist locally and supplement the bundled entries. A new import replaces the previous imported records.

## Online lookup

FreeDict is the default and works offline immediately. To switch, choose a source under **Lookup source** in Settings, click **Save lookup source**, and grant Firefox's permissions.

- **Wiktionary** fetches the English Wiktionary entry and extracts the English glosses from its French section. No account or API key is needed. It looks up published entries, including expressions with their own pages. The lookup window links back to the source entry.
- **MyMemory** is a [free hosted translation service](https://mymemory.translated.net/doc/spec.php) with usage limits.
- **LibreTranslate** uses [your own instance](https://docs.libretranslate.com/). Enter the base URL, such as `http://localhost:5000` or `https://example.org/translation/`, and an API key if your server requires one. The server needs French-to-English translation enabled.

Enable **Translate unmatched phrases with MyMemory** to keep your dictionary for lookups and translate multi-word selections that have no entry. Online lookups send the selected text to the chosen provider. Saving cards uses the local AnkiConnect endpoint in every mode.