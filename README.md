# Standard Notes plugins

Own themes and editors for Standard Notes. Each plugin lives in `packages/<identifier>/`.
GitHub Pages serves the repository.

## Install

Open https://traktuner.github.io/standard-notes-plugins/ and copy the link of a theme.
In Standard Notes (web or desktop) open Preferences, then Plugins, paste it under "Install Custom Plugin"
and confirm. Then choose the theme in the quick settings menu. Plugins sync to your other devices.

The copy button gives a `data:` link that holds the descriptor. In the web app a normal web address fails:
the app reads it with credentials, and GitHub Pages refuses that (seen with app 3.203.6).
Use the `data:` link in the desktop app too: it reads an address the same way (from the app source, not tested).

## Editors

Choose an editor for a note with the note type button above the text. The note stays plain text.
An editor receives only the note that you open with it.

**Trust:** the web and iOS apps load the editor page from GitHub Pages each time, and the desktop app installs every new version. Whoever can change this
repository could change what that page does with an open note. Keep important passwords in a password manager.
The editor code itself sends nothing; GitHub sees that the page was loaded.

- **Key Card:** write `Label: value`. Every value is masked and has a copy button, except user name, plain web
  address and expiry date. Name an entry with `Name: ...`; the name appears in the note list, so a name that
  looks like a secret is masked. Notes that were never synced keep their old list preview until the first sync or your next change. `Expires: 2027-03-01` (or `1.3.2027`, `03/2027`) shows a warning.
  When it opens a note, it replaces the list preview. It cannot do that for a locked note and says so.
  Masking only hides values on screen: the text view, search and exports still contain them.
- **Snippet Builder:** write `{{server}}` or `{{lines|100}}` in a command or prompt and fill the gaps.
  `{{name|}}` is a gap that may stay empty. A line `---` separates snippets.
  Write a default without a space before `|`. Use a fenced code block to keep lines that start with `#`.
- **Time Log:** Start and Stop, or lines such as `2027-01-05 08:00-16:30 pause 30 Website` or `2027-01-05 2h 30m Server`.
  `Bereitschaft` or `standby` counts as standby, `Einsatz` or `call-out` as call-out; the first of these words wins.
  A break can be `pause 30`, `pause 30min`, `pause 1 Std.` or `pause 0:30`.
  A day with 6 h or more of counted work and call-out time gets 30 minutes added to the totals; standby does not count. The note gets no line for this.
  The list below the totals shows what each entry counted: check it, free text is not interpreted.
  Text in quotes is only a description. Lines with a doubtful time or break are listed
  as not counted. Lines that start with `#` are comments. An entry over midnight counts in the month where it starts.
  Every entry is rounded up to the next quarter hour (0,25 h). Pick another step next to Stop, or write a line
  such as `# round 30` (minutes, `1` = exact). The setting belongs to that note. The note keeps the real times.

The editor files are built from `src/` with `python3 tools/build.py`; tests run with `node --test tests/*.test.js`.
Raise `EDITOR_VERSION` in `tools/build.py` with every change to an editor, or the desktop app keeps the old package.

## Licence

The editors and the code in `src/`, `tools/` and `tests/` are licensed under the GNU AGPL, version 3 (see `LICENSE`).
They contain [`@standardnotes/component-relay`](https://github.com/standardnotes/component-relay) 2.2.2 by
Standard Notes under the same licence. The oncloud name and logo are not covered by it.

## Themes

The oncloud themes show the oncloud logo above the folder list.
An editor plugin can read the plain text of the note that you open with it.
