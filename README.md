# Standard Notes plugins

Own themes and editors for Standard Notes. Each plugin lives in `packages/<identifier>/`.
GitHub Pages serves the repository.

## Install

Open https://traktuner.github.io/standard-notes-plugins/ and copy the link of a theme.
In Standard Notes (web or desktop) open Preferences, then Plugins, paste it under "Install Custom Plugin"
and confirm. Then choose the theme in the quick settings menu. Plugins sync to your other devices.

The copy button gives a `data:` link that holds the descriptor. In the web app a normal web address fails:
the app reads it with credentials, and GitHub Pages refuses that (seen with app 3.203.6).
In the desktop app the normal address `https://traktuner.github.io/standard-notes-plugins/packages/<identifier>/ext.json` should work too (not tested).

## Editors

Choose an editor for a note with the note type button above the text. The note stays plain text.
An editor sees only the note that you open with it. These editors make no network request.

- **Key Card:** lines such as `Secret: value` are masked and get a copy button. `Expires: 2027-03-01` shows a warning.
  When it opens a note, it replaces the list preview so that no value shows there.
- **Snippet Builder:** write `{{server}}` or `{{lines|100}}` in a command or prompt and fill the gaps.
- **Time Log:** Start and Stop, or lines such as `2027-01-05 08:00-16:30 pause 30 Website`.

The editor files are built from `src/` with `python3 tools/build.py`; tests run with `node --test tests/core.test.js`.
The editors bundle `@standardnotes/component-relay` (AGPL-3.0, see `src/shared/component-relay.LICENSE`).

## Themes

The oncloud themes show the oncloud logo above the folder list.
An editor plugin can read the plain text of the note that you open with it.
