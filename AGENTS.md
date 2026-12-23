# StartDock

A macOS-style dock for the Omarchy shell (Quickshell/QML). Behaviour: `docs/SPEC.md`. How close it is to the real Dock, and what is missing: `docs/FIDELITY.md` (keep it current when a behaviour changes).

## Checking changes

- `npm run check` before committing (the devkit's `check` plus `node --test`); the pre-commit hook runs it once `git config core.hooksPath .githooks` is set. Source files stay under ~5000 tokens (bytes/4).
- Editing `Service.qml` or another QML file: try it in the test session, never on the user's desktop (`docs/testing.md`): `scripts/dev up`, `run`, `move`, `click`, `set`, `shot FILE` (look at it), `layout`, `errors` (0 = clean), `reload` after an edit, `down` when done. `scripts/screenshots.sh` retakes the README's pictures (the other `scripts/screenshots-*.sh` the gallery's; `scripts/make-preview.sh` rebuilds `preview.png`). Listing and going public: `docs/LISTING.md`.
- Position (`bottom`, `left`, `right`): the dock is laid out once in a frame and turned onto the screen (`DockPosition.js`, docs/SPEC.md "Position"). New layout code works in the frame, never per side; a picture or a line of text inside it is stood upright again (`Transformed.qml`).
- The rules live in pure JS (`Dock*.js`, no Quickshell imports) with tests in `test/`; keep new rules there, not in QML.
- `scripts/devkit` is a submodule of `bmaltais/omarchy-plugin-devkit`: fix the kit in its own repository and move the pointer; do not edit it here.
- Every `Text` says `textFormat: Text.PlainText`. A launch is an argv list, never a shell string with a name or an id in it.
- Screens and auto-hide: the rules are `DockScreens.js` and `DockAutohide.js` (pure, time passed in, tested with a fake clock); `scripts/multiscreen.sh check` tests them end to end on two screens (`docs/testing.md` "Several screens"); `scripts/fullscreen-check.sh` tests auto-hide against Hyprland's fullscreen in the test session; the scripts that use the session's Hyprland source `scripts/nested.sh` (every `hyprctl` names the session's instance).
