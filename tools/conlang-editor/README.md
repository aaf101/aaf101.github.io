# Ithaneian Wordbook

A local editor for the website dictionary. Requires Python 3; no packages or accounts needed.

## Open the editor

On your Mac, double-click **Open Ithaneian Editor.command** in the repository folder. Leave its Terminal window running while you edit. Alternatively, from the repository root:

```sh
python3 tools/conlang-editor/server.py
```

Your browser opens at http://127.0.0.1:8766. If it does not open, visit that address yourself. Press Control+C in Terminal to stop the editor. If the port is already occupied, use `--port 8767`.

## Add and maintain words

1. Enter an English meaning and an Ithaneian word or phrase.
2. Optionally add a part of speech, comma-separated English search aliases, and notes.
3. Select **Add word** (or Command+Enter / Control+Enter). The form clears for the next word.
4. Search the vocabulary list in either language; select an entry to edit it.

One entry supplies both search directions. Duplicate words and aliases are blocked, ignoring case. Add multiple meanings to a word's notes. **Needs review** isolates imported entries missing a translation. The two original `world` placeholders are preserved for you to correct or delete.

**Custom dictionary definitions** preserve the old dictionary's exact wording. Leave them blank for new entries to use the translation and notes automatically. When changing an imported word's meaning, update or clear its custom definitions too.

## Website and publishing

The shared file is `data/ithaneian-dictionary.json`. The public `conlang.html` page loads it using `dictionary.js`. Saving in the editor changes that local file immediately. Commit and push the JSON file through your usual GitHub Pages workflow to publish new vocabulary. The initial migration also needs `conlang.html` and `dictionary.js` published.

To preview the public page locally, run `python3 -m http.server 8000` from the repository root and visit http://localhost:8000/conlang.html. Open it over HTTP rather than by double-clicking the HTML file, because browsers restrict fetching JSON from `file://` pages.

The editing API only runs locally; GitHub Pages hosts the read-only dictionary. The editor does not publish, commit, or push anything.

## Backups and concurrent edits

Every successful save first copies the previous dictionary into `data/.dictionary-backups/` (ignored by Git). Restore a backup by copying its contents over `data/ithaneian-dictionary.json` while the editor is stopped, then restart. Backups accumulate until you remove them.

If the dictionary changes in another editor or outside the app, saving is blocked instead of overwriting it. Select **Reload library** to load the latest data while retaining your form, review the current entry, and save again.

## Checks

```sh
python3 -m unittest discover -s tools/conlang-editor -p 'test_*.py'
node --check dictionary.js
node --check tools/conlang-editor/editor.js
```
