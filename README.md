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

The oncloud themes show the oncloud logo above the folder list.
An editor plugin can read the plain text of the note that you open with it.
