// The Apps tile and the Trash tile (docs/SPEC.md "Apps and Trash"): what they run and how the Trash is read. No Quickshell or QML imports, so the
// same file loads as a JS import inside the shell and via `require` under Node.
//
// Every command is an argv list, never a shell string. Apps runs nothing: it opens StartDock's own Apps panel (AppGrid.qml, DockApps.js), which
// Service.qml shows in the shell itself. Omarchy's grid of apps (`omarchy-shell omarchy.dock apps`) is the built-in `omarchy.dock` plugin's:
// StartDock replaces that plugin and, with it off, that command finds no target. The Trash is
// the XDG one (`$XDG_DATA_HOME/Trash/files`, else `~/.local/share/Trash/files`): the tile is full when that folder holds anything, dotfiles
// included. It is opened (as that folder's path, which any file manager takes) and emptied with `gio`, which does not use this process's environment: it asks the user's D-Bus session's GVfs trash daemon, which covers the home trash and every mounted drive's trash (`.Trash-UID`), so the tile, which reads the home trash only, can differ from what Empty Trash erases.

var EMPTY_TRASH_ARGV = ["gio", "trash", "--empty"];

// The folder the trashed files are in: under `xdgDataHome` when that is an absolute path (the XDG rule), else under `home`.
function trashFilesDir(xdgDataHome, home) {
  var base = typeof xdgDataHome === "string" && xdgDataHome.charAt(0) === "/" ? xdgDataHome.replace(/\/+$/, "") : home + "/.local/share";
  return base + "/Trash/files";
}

// The argv of Open on the Trash: the trash folder as a plain path. `trash:///` is a GVfs address that only some file managers (Nautilus, Nemo) understand; a path opens in any.
function openTrashArgv(dir) {
  return ["gio", "open", dir];
}

// The argv that prints the first thing in `dir` and stops: nothing printed means empty (or no folder at all). -H follows `dir` itself when it
// is a symlink (Trash/files may be one).
function trashProbeArgv(dir) {
  return ["find", "-H", dir, "-mindepth", "1", "-maxdepth", "1", "-print", "-quit"];
}

// Whether the probe's output says the trash has something in it.
function trashIsFull(output) {
  return typeof output === "string" && output.trim().length > 0;
}

// Whether a click on this tile opens the Apps panel.
function opensApps(item) {
  return !!item && item.kind === "system" && item.system === "apps";
}

// The argv of a click on a system tile, null when it has none (the Apps tile opens the panel instead: opensApps).
function clickArgv(item, trashDir) {
  if (!item || item.kind !== "system") return null;
  if (item.system === "trash") return openTrashArgv(trashDir);
  return null;
}

// The argv of a menu action of the Trash (DockMenu.js), null for any other. Emptying is refused when the trash is not full as far as is known.
function actionArgv(action, trashFull, trashDir) {
  if (!action) return null;
  if (action.type === "openTrash") return openTrashArgv(trashDir);
  if (action.type === "emptyTrash") return trashFull ? EMPTY_TRASH_ARGV.slice() : null;
  return null;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    opensApps: opensApps, openTrashArgv: openTrashArgv, EMPTY_TRASH_ARGV: EMPTY_TRASH_ARGV, trashFilesDir: trashFilesDir,
    trashProbeArgv: trashProbeArgv, trashIsFull: trashIsFull, clickArgv: clickArgv, actionArgv: actionArgv,
  };
}
